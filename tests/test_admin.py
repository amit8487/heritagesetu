"""Unit and router tests for Phase 4 admin verification endpoints."""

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
    def __init__(self, rows):
        self._rows = rows

    def all(self):
        return self._rows

    def first(self):
        return self._rows[0] if self._rows else None


class _FakeAdminSession:
    """Minimal AsyncSession stub for admin router tests."""

    def __init__(self, *, artisans=None, offers=None) -> None:
        self.artisans = artisans or {}
        self.offers = offers or {}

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
        criteria = getattr(statement, "_where_criteria", ())
        for criterion in criteria:
            left_name = getattr(getattr(criterion, "left", None), "name", None)
            if left_name == "public_id":
                target = str(criterion.right.value)
                matches = [
                    artisan
                    for artisan in self.artisans.values()
                    if str(artisan.public_id) == target
                ]
                return _FakeExecResult(matches)

        pending = [
            artisan
            for artisan in self.artisans.values()
            if artisan.verification_status == SellerVerificationStatus.PENDING
        ]
        pending.sort(key=lambda a: a.artisan_id)
        return _FakeExecResult(pending)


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

    def _make_offer(self, offer_id: int, artisan_id: int):
        return SimpleNamespace(
            offer_id=offer_id,
            artisan_id=artisan_id,
            design_id=10,
            title="Banarasi Saree",
            material="Silk",
            price_inr=2000,
            stock=3,
            evidence_summary="Sample evidence",
            product_evidence_status=ProductEvidenceStatus.PENDING,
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

        seller_token = create_access_token(subject="1", role="seller")
        res = client.get(
            "/admin/sellers/pending",
            headers={"Authorization": f"Bearer {seller_token}"},
        )
        self.assertEqual(res.status_code, 403)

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

        bad = client.patch(
            "/admin/offers/101/verify",
            json={"status": "approved", "reason": "Invalid offer status"},
        )
        self.assertEqual(bad.status_code, 422)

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
