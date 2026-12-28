"""Unit and router tests for Phase 3 seller endpoints."""

from datetime import datetime, timezone
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.dependencies import get_current_artisan, get_session
from app.api.router.seller import router as seller_router
from app.models.artisan import SellerVerificationStatus
from app.models.craft_design import CraftDesign
from app.models.order import OrderStatus
from app.models.product_offer import ProductEvidenceStatus, ProductOffer


class _FakeExecResult:
    def __init__(self, rows):
        self._rows = rows

    def all(self):
        return self._rows


class _FakeSellerSession:
    """Minimal AsyncSession stub for seller router tests."""

    def __init__(self, *, designs=None, offers=None, order_rows=None) -> None:
        self.designs = designs or {}
        self.offers = offers or {}
        self.order_rows = order_rows or []
        self._next_offer_id = 200

    async def get(self, model, pk):
        if model is CraftDesign:
            return self.designs.get(pk)
        if model is ProductOffer:
            return self.offers.get(pk)
        return None

    def add(self, obj) -> None:
        if getattr(obj, "offer_id", None) is None and hasattr(obj, "public_provenance_id"):
            obj.offer_id = self._next_offer_id
            self._next_offer_id += 1
            self.offers[obj.offer_id] = obj

    async def flush(self) -> None:
        return None

    async def refresh(self, obj) -> None:
        return None

    async def exec(self, statement):
        return _FakeExecResult(self.order_rows)


class TestSellerEndpoints(unittest.TestCase):
    """Verify /seller/me, /seller/offers, and /seller/orders contracts."""

    def _make_artisan(
        self,
        *,
        artisan_id: int = 1,
        public_id: str = "11111111-1111-4111-8111-111111111101",
        status: SellerVerificationStatus = SellerVerificationStatus.APPROVED,
    ):
        return SimpleNamespace(
            artisan_id=artisan_id,
            public_id=public_id,
            name="Ravi Weavers",
            email="ravi@example.com",
            password_hash="secret-hash",
            district="Varanasi",
            craft="Banarasi Saree",
            personal_story="Third-generation weaver",
            credential_summary="Demo credential",
            verification_status=status,
            reviewed_at=None,
            review_reason=None,
        )

    def _build_client(self, artisan, fake_session):
        app = FastAPI()
        app.include_router(seller_router)
        app.dependency_overrides[get_current_artisan] = lambda: artisan

        async def _override_session():
            yield fake_session

        app.dependency_overrides[get_session] = _override_session
        return TestClient(app)

    def test_get_and_patch_seller_me_excludes_password_and_status_injection(self) -> None:
        artisan = self._make_artisan(status=SellerVerificationStatus.PENDING)
        client = self._build_client(artisan, _FakeSellerSession())

        res = client.get("/seller/me")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["public_id"], "11111111-1111-4111-8111-111111111101")
        self.assertNotIn("artisan_id", data)
        self.assertEqual(data["verification_status"], "pending")
        self.assertNotIn("password_hash", data)

        # Extra forbidden field must be rejected (422)
        bad = client.patch("/seller/me", json={"verification_status": "approved"})
        self.assertEqual(bad.status_code, 422)

        ok = client.patch("/seller/me", json={"personal_story": "Updated story"})
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.json()["personal_story"], "Updated story")

    def test_post_seller_offer_requires_approved_seller_and_valid_design(self) -> None:
        pending_artisan = self._make_artisan(status=SellerVerificationStatus.PENDING)
        session = _FakeSellerSession(designs={10: SimpleNamespace(design_id=10)})
        pending_client = self._build_client(pending_artisan, session)

        payload = {
            "design_id": 10,
            "title": "Banarasi Saree",
            "material": "Silk",
            "price_inr": 2000,
            "stock": 3,
            "evidence_summary": "Sample evidence",
        }
        res_forbidden = pending_client.post("/seller/offers", json=payload)
        self.assertEqual(res_forbidden.status_code, 403)

        approved_artisan = self._make_artisan(status=SellerVerificationStatus.APPROVED)
        approved_client = self._build_client(approved_artisan, session)

        res_missing_design = approved_client.post(
            "/seller/offers", json={**payload, "design_id": 999}
        )
        self.assertEqual(res_missing_design.status_code, 404)

        with patch(
            "app.services.seller_service.ProductOffer",
            side_effect=lambda **kwargs: SimpleNamespace(
                offer_id=None, reviewed_at=None, review_reason=None, **kwargs
            ),
        ):
            res_ok = approved_client.post("/seller/offers", json=payload)
        self.assertEqual(res_ok.status_code, 201)
        created = res_ok.json()
        self.assertEqual(
            created["artisan_public_id"],
            "11111111-1111-4111-8111-111111111101",
        )
        self.assertNotIn("artisan_id", created)
        self.assertEqual(created["product_evidence_status"], "pending")
        self.assertEqual(created["evidence_label"], "pending")
        self.assertTrue(created["public_provenance_id"].startswith("offer-"))
        self.assertEqual(
            created["provenance_url"], f"/verify/{created['public_provenance_id']}"
        )

    def test_patch_seller_offer_enforces_ownership_and_404(self) -> None:
        artisan = self._make_artisan(artisan_id=1)
        other_offer = SimpleNamespace(
            offer_id=105,
            artisan_id=2,
            design_id=10,
            title="Other",
            material="Silk",
            price_inr=1500,
            stock=1,
            image_url=None,
            evidence_summary="Pending",
            product_evidence_status=ProductEvidenceStatus.PENDING,
            public_provenance_id="demo-105",
            reviewed_at=None,
            review_reason=None,
        )
        own_offer = SimpleNamespace(
            offer_id=101,
            artisan_id=1,
            design_id=10,
            title="Banarasi Saree",
            material="Silk",
            price_inr=2000,
            stock=3,
            image_url=None,
            evidence_summary="Not yet reviewed",
            product_evidence_status=ProductEvidenceStatus.PENDING,
            public_provenance_id="demo-101",
            reviewed_at=None,
            review_reason=None,
        )
        client = self._build_client(
            artisan, _FakeSellerSession(offers={101: own_offer, 105: other_offer})
        )

        self.assertEqual(
            client.patch("/seller/offers/999", json={"stock": 5}).status_code, 404
        )
        self.assertEqual(
            client.patch("/seller/offers/105", json={"stock": 5}).status_code, 403
        )
        # Seller must not be able to self-verify evidence or inject negative stock
        self.assertEqual(
            client.patch(
                "/seller/offers/101", json={"product_evidence_status": "reviewed"}
            ).status_code,
            422,
        )
        self.assertEqual(
            client.patch("/seller/offers/101", json={"stock": -1}).status_code, 422
        )
        res = client.patch("/seller/offers/101", json={"stock": 5, "price_inr": 2100})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["stock"], 5)
        self.assertEqual(res.json()["price_inr"], 2100)

    def test_get_seller_orders_returns_items_without_consumer_pii(self) -> None:
        artisan = self._make_artisan(artisan_id=1)
        order = SimpleNamespace(
            order_id=501,
            consumer_id=99,
            status=OrderStatus.PLACED,
            created_at=datetime(2026, 12, 28, 14, 0, tzinfo=timezone.utc),
        )
        offer = SimpleNamespace(offer_id=101, title="Banarasi Saree")
        order_item = SimpleNamespace(
            item_id=1,
            order_id=501,
            offer_id=101,
            quantity=2,
            unit_price_inr=2000,
        )
        client = self._build_client(
            artisan, _FakeSellerSession(order_rows=[(order_item, order, offer)])
        )

        res = client.get("/seller/orders")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(
            data["artisan_public_id"],
            "11111111-1111-4111-8111-111111111101",
        )
        self.assertNotIn("artisan_id", data)
        self.assertEqual(len(data["items"]), 1)
        item = data["items"][0]
        self.assertEqual(item["line_total_inr"], 4000)
        self.assertEqual(item["order_status"], "placed")
        for pii_key in ("consumer_id", "consumer_name", "consumer_email"):
            self.assertNotIn(pii_key, item)


if __name__ == "__main__":
    unittest.main()
