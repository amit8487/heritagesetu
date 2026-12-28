from datetime import datetime, timezone
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.dependencies import get_current_artisan, get_session
from app.api.router.seller import router as seller_router
from app.core.security import create_access_token
from app.models.artisan import SellerVerificationStatus
from app.models.craft_design import CraftDesign
from app.models.order import OrderStatus
from app.models.product_offer import ProductEvidenceStatus, ProductOffer


class _FakeExecResult:
    def __init__(self, *, rows=None, scalar=None):
        self._rows = rows if rows is not None else []
        self._scalar = scalar

    def all(self):
        return self._rows

    def one(self):
        return self._scalar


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
        sql_text = str(statement)
        if "FROM order_items" in sql_text:
            return _FakeExecResult(rows=self.order_rows)

        # Emulate list_seller_offers count + paginated query
        criteria = getattr(statement, "_where_criteria", ())
        artisan_id = None
        evidence_status = None
        for criterion in criteria:
            col_name = getattr(criterion.left, "name", "")
            val = getattr(criterion.right, "value", None)
            if col_name == "artisan_id":
                artisan_id = val
            elif col_name == "product_evidence_status":
                evidence_status = val

        filtered = [
            o
            for o in self.offers.values()
            if (artisan_id is None or o.artisan_id == artisan_id)
            and (evidence_status is None or o.product_evidence_status == evidence_status)
        ]
        filtered.sort(key=lambda o: o.offer_id)

        if "count(" in sql_text.lower():
            return _FakeExecResult(scalar=len(filtered))

        offset = statement._offset or 0
        limit = statement._limit
        paged = filtered[offset : offset + limit if limit is not None else None]
        return _FakeExecResult(rows=paged)


class TestSellerEndpoints(unittest.TestCase):
    """Verify /seller/me, /seller/offers, and /seller/orders contracts."""

    def _make_artisan(
        self,
        *,
        artisan_id: int = 1,
        public_id: str = "11111111-1111-4111-8111-111111111101",
        status: SellerVerificationStatus = SellerVerificationStatus.APPROVED,
    ):
        reviewed_at = (
            datetime(2026, 12, 28, 10, 0, tzinfo=timezone.utc)
            if status == SellerVerificationStatus.APPROVED
            else None
        )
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
            reviewed_at=reviewed_at,
            reviewer_id="admin@heritagesetu.demo" if reviewed_at else None,
            review_reason="Synthetic demo credentials reviewed" if reviewed_at else None,
        )

    def _make_offer(
        self,
        offer_id: int,
        artisan_id: int,
        evidence_status: ProductEvidenceStatus = ProductEvidenceStatus.PENDING,
    ):
        reviewed_at = (
            datetime(2026, 12, 28, 11, 0, tzinfo=timezone.utc)
            if evidence_status != ProductEvidenceStatus.PENDING
            else None
        )
        return SimpleNamespace(
            offer_id=offer_id,
            artisan_id=artisan_id,
            design_id=10,
            title=f"Banarasi Saree #{offer_id}",
            material="Silk",
            price_inr=2000,
            stock=3,
            image_url=None,
            evidence_summary="Synthetic evidence",
            product_evidence_status=evidence_status,
            public_provenance_id=f"demo-{offer_id}",
            reviewed_at=reviewed_at,
            reviewer_id="admin@heritagesetu.demo" if reviewed_at else None,
            review_reason="Synthetic review" if reviewed_at else None,
        )

    def _build_client(self, artisan, fake_session, *, override_auth: bool = True):
        app = FastAPI()
        app.include_router(seller_router)
        if override_auth:
            app.dependency_overrides[get_current_artisan] = lambda: artisan

        async def _override_session():
            yield fake_session

        app.dependency_overrides[get_session] = _override_session
        return TestClient(app)

    def test_seller_endpoints_reject_missing_and_wrong_role_tokens(self) -> None:
        client = self._build_client(None, _FakeSellerSession(), override_auth=False)
        self.assertEqual(client.get("/seller/offers").status_code, 401)
        consumer_token = create_access_token(subject="1", role="consumer")
        res = client.get(
            "/seller/offers", headers={"Authorization": f"Bearer {consumer_token}"}
        )
        self.assertEqual(res.status_code, 403)

    def test_seller_profile_personal_story_keeps_approval_but_credential_edit_resets_pending(
        self,
    ) -> None:
        artisan = self._make_artisan(status=SellerVerificationStatus.APPROVED)
        client = self._build_client(artisan, _FakeSellerSession())

        res = client.get("/seller/me")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["public_id"], "11111111-1111-4111-8111-111111111101")
        self.assertNotIn("artisan_id", res.json())
        self.assertNotIn("password_hash", res.json())

        # Forbidden field injection still rejected
        self.assertEqual(
            client.patch("/seller/me", json={"verification_status": "rejected"}).status_code,
            422,
        )

        # Ordinary personal story edit preserves approval and review metadata
        story_res = client.patch(
            "/seller/me", json={"personal_story": "Updated weaving heritage story"}
        )
        self.assertEqual(story_res.status_code, 200)
        self.assertEqual(story_res.json()["verification_status"], "approved")
        self.assertIsNotNone(story_res.json()["reviewed_at"])

        # Material credential/identity edit resets seller to pending and clears stale review metadata
        cred_res = client.patch(
            "/seller/me", json={"credential_summary": "New cluster certificate #99"}
        )
        self.assertEqual(cred_res.status_code, 200)
        self.assertEqual(cred_res.json()["verification_status"], "pending")
        self.assertIsNone(cred_res.json()["reviewed_at"])
        self.assertIsNone(cred_res.json()["review_reason"])
        self.assertIsNone(artisan.reviewer_id)

    def test_list_seller_offers_isolates_owner_filters_and_paginates(self) -> None:
        pending_artisan = self._make_artisan(
            artisan_id=1, status=SellerVerificationStatus.PENDING
        )
        offers = {
            101: self._make_offer(101, 1, ProductEvidenceStatus.PENDING),
            102: self._make_offer(102, 1, ProductEvidenceStatus.REVIEWED),
            103: self._make_offer(103, 1, ProductEvidenceStatus.REJECTED),
            104: self._make_offer(104, 2, ProductEvidenceStatus.REVIEWED),
        }
        client = self._build_client(pending_artisan, _FakeSellerSession(offers=offers))

        res = client.get("/seller/offers", params={"limit": 2, "offset": 1})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(
            data["artisan_public_id"],
            "11111111-1111-4111-8111-111111111101",
        )
        self.assertNotIn("artisan_id", data)
        self.assertEqual(data["total"], 3)
        self.assertEqual(data["limit"], 2)
        self.assertEqual(data["offset"], 1)
        self.assertEqual([item["offer_id"] for item in data["items"]], [102, 103])
        self.assertNotIn("artisan_id", data["items"][0])

        filtered = client.get("/seller/offers", params={"status": "reviewed"})
        self.assertEqual(filtered.status_code, 200)
        self.assertEqual(filtered.json()["total"], 1)
        self.assertEqual(filtered.json()["items"][0]["offer_id"], 102)
        self.assertEqual(filtered.json()["items"][0]["evidence_label"], "demo-reviewed")

        # Empty seller list works
        empty_client = self._build_client(
            self._make_artisan(artisan_id=99), _FakeSellerSession(offers=offers)
        )
        empty_res = empty_client.get("/seller/offers")
        self.assertEqual(empty_res.status_code, 200)
        self.assertEqual(empty_res.json()["total"], 0)
        self.assertEqual(empty_res.json()["items"], [])

        # Invalid pagination and filter bounds rejected with 422
        self.assertEqual(client.get("/seller/offers", params={"limit": 101}).status_code, 422)
        self.assertEqual(client.get("/seller/offers", params={"offset": -1}).status_code, 422)
        self.assertEqual(client.get("/seller/offers", params={"status": "bogus"}).status_code, 422)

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
        self.assertEqual(pending_client.post("/seller/offers", json=payload).status_code, 403)

        rejected_artisan = self._make_artisan(status=SellerVerificationStatus.REJECTED)
        rejected_client = self._build_client(rejected_artisan, session)
        self.assertEqual(rejected_client.post("/seller/offers", json=payload).status_code, 403)

        approved_artisan = self._make_artisan(status=SellerVerificationStatus.APPROVED)
        approved_client = self._build_client(approved_artisan, session)
        self.assertEqual(
            approved_client.post("/seller/offers", json={**payload, "design_id": 999}).status_code,
            404,
        )

        with patch(
            "app.services.seller_service.ProductOffer",
            side_effect=lambda **kwargs: SimpleNamespace(
                offer_id=None,
                reviewed_at=None,
                reviewer_id=None,
                review_reason=None,
                **kwargs,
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
        self.assertTrue(created["public_provenance_id"].startswith("offer-"))

    def test_patch_seller_offer_reverification_and_ownership_rules(self) -> None:
        artisan = self._make_artisan(artisan_id=1)
        other_offer = self._make_offer(105, 2, ProductEvidenceStatus.PENDING)
        own_reviewed = self._make_offer(101, 1, ProductEvidenceStatus.REVIEWED)
        client = self._build_client(
            artisan, _FakeSellerSession(offers={101: own_reviewed, 105: other_offer})
        )

        self.assertEqual(client.patch("/seller/offers/999", json={"stock": 5}).status_code, 404)
        self.assertEqual(client.patch("/seller/offers/105", json={"stock": 5}).status_code, 403)
        self.assertEqual(
            client.patch("/seller/offers/101", json={"product_evidence_status": "reviewed"}).status_code,
            422,
        )

        # Price/stock-only edit MUST preserve reviewed status and metadata
        price_res = client.patch("/seller/offers/101", json={"stock": 5, "price_inr": 2100})
        self.assertEqual(price_res.status_code, 200)
        self.assertEqual(price_res.json()["stock"], 5)
        self.assertEqual(price_res.json()["price_inr"], 2100)
        self.assertEqual(price_res.json()["product_evidence_status"], "reviewed")
        self.assertIsNotNone(price_res.json()["reviewed_at"])

        # Material/evidence change MUST reset offer back to pending and clear stale review metadata
        material_res = client.patch(
            "/seller/offers/101",
            json={"material": "Synthetic Blend", "evidence_summary": "Updated loom photos"},
        )
        self.assertEqual(material_res.status_code, 200)
        self.assertEqual(material_res.json()["product_evidence_status"], "pending")
        self.assertEqual(material_res.json()["evidence_label"], "pending")
        self.assertIsNone(material_res.json()["reviewed_at"])
        self.assertIsNone(material_res.json()["review_reason"])
        self.assertIsNone(own_reviewed.reviewer_id)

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
        item = data["items"][0]
        self.assertEqual(item["line_total_inr"], 4000)
        for pii_key in ("consumer_id", "consumer_name", "consumer_email"):
            self.assertNotIn(pii_key, item)


if __name__ == "__main__":
    unittest.main()
