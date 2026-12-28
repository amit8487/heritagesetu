from types import SimpleNamespace
import unittest
import uuid

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.dependencies import AdminIdentity, get_session, require_admin
from app.api.router.admin import router as admin_router
from app.core.security import create_access_token
from app.models.artisan import Artisan, SellerVerificationStatus
from app.models.product_offer import ProductEvidenceStatus, ProductOffer


class _FakeExecResult:
    def __init__(self, *, rows=None, scalar=None, first_row=None):
        self._rows = rows if rows is not None else []
        self._scalar = scalar
        self._first_row = first_row

    def all(self):
        return self._rows

    def one(self):
        return self._scalar

    def first(self):
        if self._first_row is not None:
            return self._first_row
        return self._rows[0] if self._rows else None


class _FakeAdminSession:
    """Minimal AsyncSession stub for admin router tests."""

    def __init__(self, *, artisans=None, offers=None, designs=None) -> None:
        self.artisans = artisans or {}
        self.offers = offers or {}
        self.designs = designs or {
            10: SimpleNamespace(
                design_id=10, craft_name="Banarasi Saree", district="Varanasi"
            )
        }

    async def get(self, model, pk):
        if model is Artisan:
            return self.artisans.get(pk)
        if model is ProductOffer:
            return self.offers.get(pk)
        return None

    def add(self, obj) -> None:
        return None

    async def flush(self) -> None:
        return None

    async def refresh(self, obj) -> None:
        return None

    async def exec(self, statement):
        sql_text = str(statement)
        criteria = getattr(statement, "_where_criteria", ())

        if "FROM artisans" in sql_text and "JOIN" not in sql_text:
            for criterion in criteria:
                if getattr(getattr(criterion, "left", None), "name", "") == "public_id":
                    target = str(getattr(criterion.right, "value", ""))
                    matches = [
                        artisan
                        for artisan in self.artisans.values()
                        if str(artisan.public_id) == target
                    ]
                    return _FakeExecResult(
                        rows=matches,
                        first_row=matches[0] if matches else None,
                    )

            pending = [
                artisan
                for artisan in self.artisans.values()
                if artisan.verification_status == SellerVerificationStatus.PENDING
            ]
            pending.sort(key=lambda a: a.artisan_id)
            return _FakeExecResult(rows=pending)

        if "count(" in sql_text.lower():
            pending_count = sum(
                1
                for o in self.offers.values()
                if o.product_evidence_status == ProductEvidenceStatus.PENDING
            )
            return _FakeExecResult(scalar=pending_count)

        for criterion in criteria:
            if getattr(criterion.left, "name", "") == "offer_id":
                offer = self.offers.get(getattr(criterion.right, "value", None))
                if offer is None:
                    return _FakeExecResult(first_row=None)
                artisan = self.artisans[offer.artisan_id]
                design = self.designs[offer.design_id]
                return _FakeExecResult(first_row=(offer, artisan, design))

        pending_rows = [
            (o, self.artisans[o.artisan_id], self.designs[o.design_id])
            for o in sorted(self.offers.values(), key=lambda x: x.offer_id)
            if o.product_evidence_status == ProductEvidenceStatus.PENDING
        ]
        offset = statement._offset or 0
        limit = statement._limit
        paged = pending_rows[offset : offset + limit if limit is not None else None]
        return _FakeExecResult(rows=paged)


class TestAdminEndpoints(unittest.TestCase):
    """Verify /admin/sellers/* and /admin/offers/* contracts and role guards."""

    def _make_artisan(
        self,
        artisan_id: int,
        name: str,
        status: SellerVerificationStatus,
        public_id: str | None = None,
    ):
        return SimpleNamespace(
            artisan_id=artisan_id,
            public_id=public_id or str(uuid.uuid4()),
            name=name,
            email=f"{name.lower().replace(' ', '')}@example.com",
            password_hash="hashed-secret",
            district="Varanasi",
            craft="Banarasi Saree",
            personal_story="Heritage weaver",
            credential_summary="Synthetic demo credential",
            verification_status=status,
            reviewed_at=None,
            reviewer_id=None,
            review_reason=None,
        )

    def _make_offer(
        self,
        offer_id: int,
        artisan_id: int,
        evidence_status: ProductEvidenceStatus = ProductEvidenceStatus.PENDING,
    ):
        return SimpleNamespace(
            offer_id=offer_id,
            artisan_id=artisan_id,
            design_id=10,
            title=f"Banarasi Saree #{offer_id}",
            material="Silk",
            price_inr=2000,
            stock=3,
            image_url=None,
            evidence_summary="Sample evidence",
            product_evidence_status=evidence_status,
            public_provenance_id=f"demo-{offer_id}",
            reviewed_at=None,
            reviewer_id=None,
            review_reason=None,
        )

    def _build_client(self, session, *, override_admin: bool = True):
        app = FastAPI()
        app.include_router(admin_router)
        if override_admin:
            app.dependency_overrides[require_admin] = lambda: AdminIdentity(
                email="admin@heritagesetu.demo"
            )

        async def _override_session():
            yield session

        app.dependency_overrides[get_session] = _override_session
        return TestClient(app)

    def test_admin_endpoints_enforce_401_and_403_without_valid_admin_token(self) -> None:
        client = self._build_client(_FakeAdminSession(), override_admin=False)

        self.assertEqual(client.get("/admin/sellers/pending").status_code, 401)
        self.assertEqual(client.get("/admin/offers/pending").status_code, 401)

        seller_token = create_access_token(subject="1", role="seller")
        self.assertEqual(
            client.get(
                "/admin/sellers/pending",
                headers={"Authorization": f"Bearer {seller_token}"},
            ).status_code,
            403,
        )
        self.assertEqual(
            client.get(
                "/admin/offers/pending",
                headers={"Authorization": f"Bearer {seller_token}"},
            ).status_code,
            403,
        )

    def test_list_pending_and_get_seller_detail_omit_password_hash(self) -> None:
        uid1 = "11111111-1111-4111-8111-111111111101"
        uid2 = "22222222-2222-4222-8222-222222222202"
        missing_uid = "99999999-9999-4999-8999-999999999999"
        a1 = self._make_artisan(1, "Ravi Weavers", SellerVerificationStatus.PENDING, uid1)
        a2 = self._make_artisan(2, "Sharma Handloom", SellerVerificationStatus.APPROVED, uid2)
        client = self._build_client(_FakeAdminSession(artisans={1: a1, 2: a2}))

        pending_res = client.get("/admin/sellers/pending")
        self.assertEqual(pending_res.status_code, 200)
        pending = pending_res.json()
        self.assertEqual(len(pending), 1)
        self.assertEqual(pending[0]["public_id"], uid1)
        self.assertNotIn("artisan_id", pending[0])
        self.assertNotIn("password_hash", pending[0])

        detail_res = client.get(f"/admin/sellers/{uid1}")
        self.assertEqual(detail_res.status_code, 200)
        detail = detail_res.json()
        self.assertEqual(detail["public_id"], uid1)
        self.assertEqual(detail["email"], "raviweavers@example.com")
        self.assertNotIn("artisan_id", detail)
        self.assertNotIn("password_hash", detail)

        self.assertEqual(client.get(f"/admin/sellers/{missing_uid}").status_code, 404)
        self.assertEqual(client.get("/admin/sellers/not-a-uuid").status_code, 422)

    def test_list_pending_offers_and_offer_detail_exclude_non_pending_and_secrets(
        self,
    ) -> None:
        a1 = self._make_artisan(1, "Ravi Weavers", SellerVerificationStatus.APPROVED)
        offers = {
            101: self._make_offer(101, 1, ProductEvidenceStatus.PENDING),
            102: self._make_offer(102, 1, ProductEvidenceStatus.REVIEWED),
            103: self._make_offer(103, 1, ProductEvidenceStatus.PENDING),
            104: self._make_offer(104, 1, ProductEvidenceStatus.REJECTED),
        }
        client = self._build_client(_FakeAdminSession(artisans={1: a1}, offers=offers))

        queue_res = client.get("/admin/offers/pending", params={"limit": 1, "offset": 1})
        self.assertEqual(queue_res.status_code, 200)
        queue_data = queue_res.json()
        self.assertEqual(queue_data["total"], 2)
        self.assertEqual(len(queue_data["items"]), 1)
        item = queue_data["items"][0]
        self.assertEqual(item["offer_id"], 103)
        self.assertEqual(item["artisan_public_id"], a1.public_id)
        self.assertNotIn("artisan_id", item)
        self.assertEqual(item["artisan_name"], "Ravi Weavers")
        self.assertEqual(item["craft_name"], "Banarasi Saree")
        self.assertEqual(item["seller_verification_status"], "approved")
        self.assertEqual(item["product_evidence_status"], "pending")
        self.assertNotIn("password_hash", item)
        self.assertNotIn("email", item)

        self.assertEqual(
            client.get("/admin/offers/pending", params={"limit": 101}).status_code, 422
        )
        self.assertEqual(
            client.get("/admin/offers/pending", params={"offset": -1}).status_code, 422
        )

        detail_res = client.get("/admin/offers/102")
        self.assertEqual(detail_res.status_code, 200)
        self.assertEqual(detail_res.json()["evidence_label"], "demo-reviewed")
        self.assertEqual(client.get("/admin/offers/999").status_code, 404)

    def test_verify_seller_records_metadata_and_never_auto_verifies_offers(self) -> None:
        uid1 = "11111111-1111-4111-8111-111111111101"
        missing_uid = "99999999-9999-4999-8999-999999999999"
        artisan = self._make_artisan(1, "Ravi Weavers", SellerVerificationStatus.PENDING, uid1)
        offer_101 = self._make_offer(101, artisan_id=1)
        client = self._build_client(
            _FakeAdminSession(artisans={1: artisan}, offers={101: offer_101})
        )

        res = client.patch(
            f"/admin/sellers/{uid1}/verify",
            json={"status": "approved", "reason": "Synthetic demo credentials reviewed"},
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["public_id"], uid1)
        self.assertNotIn("artisan_id", data)
        self.assertEqual(data["verification_status"], "approved")
        self.assertEqual(data["reviewer_id"], "admin@heritagesetu.demo")
        self.assertEqual(data["review_reason"], "Synthetic demo credentials reviewed")
        self.assertIsNotNone(data["reviewed_at"])

        # Seller approval must NEVER automatically verify their product offers
        self.assertEqual(offer_101.product_evidence_status, ProductEvidenceStatus.PENDING)
        self.assertEqual(
            client.patch(
                f"/admin/sellers/{missing_uid}/verify",
                json={"status": "rejected", "reason": "Missing"},
            ).status_code,
            404,
        )

    def test_verify_offer_sets_reviewed_or_rejected_with_demo_label(self) -> None:
        uid1 = "11111111-1111-4111-8111-111111111101"
        artisan = self._make_artisan(1, "Ravi Weavers", SellerVerificationStatus.APPROVED, uid1)
        offer_101 = self._make_offer(101, artisan_id=1)
        client = self._build_client(
            _FakeAdminSession(artisans={1: artisan}, offers={101: offer_101})
        )

        self.assertEqual(
            client.patch(
                "/admin/offers/101/verify",
                json={"status": "approved", "reason": "Invalid offer status"},
            ).status_code,
            422,
        )

        ok = client.patch(
            "/admin/offers/101/verify",
            json={"status": "reviewed", "reason": "Synthetic weave photos checked"},
        )
        self.assertEqual(ok.status_code, 200)
        data = ok.json()
        self.assertEqual(data["offer_id"], 101)
        self.assertEqual(data["artisan_public_id"], uid1)
        self.assertNotIn("artisan_id", data)
        self.assertEqual(data["product_evidence_status"], "reviewed")
        self.assertEqual(data["evidence_label"], "demo-reviewed")
        self.assertEqual(data["reviewer_id"], "admin@heritagesetu.demo")
        self.assertIs(data["is_demo"], True)

        self.assertEqual(
            client.patch(
                "/admin/offers/999/verify",
                json={"status": "rejected", "reason": "Missing offer"},
            ).status_code,
            404,
        )


if __name__ == "__main__":
    unittest.main()
