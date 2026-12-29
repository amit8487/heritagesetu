from datetime import datetime, timezone
import os
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.api.dependencies import get_session
from app.api.router.provenance import router as provenance_router
from app.core.config import Settings, get_settings
from app.models.artisan import SellerVerificationStatus
from app.models.product_offer import ProductEvidenceStatus
from app.schemas.admin import AdminOfferVerifyRequest, AdminSellerVerifyRequest
from app.schemas.seller import SellerOfferCreate, SellerProfileUpdate
from app.services.provenance_service import build_provenance_url, generate_qr_png


class _FakeExecResult:
    def __init__(self, row):
        self._row = row

    def first(self):
        return self._row


class _FakeAsyncSession:
    """Minimal AsyncSession stub returning (ProductOffer, Artisan, CraftDesign) tuples."""

    def __init__(self, records: dict[str, tuple]) -> None:
        self._records = records

    async def exec(self, statement):
        criteria = getattr(statement, "_where_criteria", ())
        public_id = criteria[0].right.value if criteria else None
        return _FakeExecResult(self._records.get(public_id))


class TestProvenanceEndpoints(unittest.TestCase):
    """Verify GET /verify/{public_id} and GET /verify/{public_id}/qr contracts."""

    def setUp(self) -> None:
        get_settings.cache_clear()
        settings_patcher = patch(
            "app.services.provenance_service.settings",
            Settings(app_env="development", public_base_url="", _env_file=None),
        )
        settings_patcher.start()
        self.addCleanup(settings_patcher.stop)
        self.addCleanup(get_settings.cache_clear)

        design = SimpleNamespace(
            design_id=10,
            craft_name="Banarasi Saree",
            district="Varanasi",
        )
        artisan_1 = SimpleNamespace(
            artisan_id=1,
            name="Ravi Weavers",
            district="Varanasi",
            verification_status=SellerVerificationStatus.APPROVED,
        )
        artisan_2 = SimpleNamespace(
            artisan_id=2,
            name="Sharma Handloom",
            district="Varanasi",
            verification_status=SellerVerificationStatus.APPROVED,
        )
        artisan_pending = SimpleNamespace(
            artisan_id=3,
            name="Kashi Loom Collective",
            district="Varanasi",
            verification_status=SellerVerificationStatus.PENDING,
        )
        artisan_rejected = SimpleNamespace(
            artisan_id=4,
            name="Revoked Loom Works",
            district="Varanasi",
            verification_status=SellerVerificationStatus.REJECTED,
        )
        offer_101 = SimpleNamespace(
            offer_id=101,
            artisan_id=1,
            design_id=10,
            title="Banarasi Saree",
            material="Silk",
            price_inr=2000,
            stock=3,
            evidence_summary="Not yet reviewed",
            product_evidence_status=ProductEvidenceStatus.PENDING,
            public_provenance_id="demo-101",
            reviewed_at=None,
        )
        offer_102 = SimpleNamespace(
            offer_id=102,
            artisan_id=2,
            design_id=10,
            title="Katan Silk Banarasi Saree",
            material="Katan Silk",
            price_inr=2400,
            stock=2,
            evidence_summary="Synthetic loom inspection photos reviewed",
            product_evidence_status=ProductEvidenceStatus.REVIEWED,
            public_provenance_id="demo-102",
            reviewed_at=datetime(2026, 12, 28, 12, 0, tzinfo=timezone.utc),
        )
        offer_103 = SimpleNamespace(
            offer_id=103,
            artisan_id=3,
            design_id=10,
            title="Pending Seller Offer",
            material="Silk",
            price_inr=1800,
            stock=3,
            evidence_summary="Not yet reviewed",
            product_evidence_status=ProductEvidenceStatus.PENDING,
            public_provenance_id="demo-103",
            reviewed_at=None,
        )
        offer_104 = SimpleNamespace(
            offer_id=104,
            artisan_id=4,
            design_id=10,
            title="Historical Reviewed Offer",
            material="Silk",
            price_inr=2500,
            stock=2,
            evidence_summary="Historical synthetic evidence reviewed",
            product_evidence_status=ProductEvidenceStatus.REVIEWED,
            public_provenance_id="demo-104",
            reviewed_at=datetime(2026, 12, 28, 10, 0, tzinfo=timezone.utc),
        )

        self.fake_session = _FakeAsyncSession(
            {
                "demo-101": (offer_101, artisan_1, design),
                "demo-102": (offer_102, artisan_2, design),
                "demo-103": (offer_103, artisan_pending, design),
                "demo-104": (offer_104, artisan_rejected, design),
            }
        )

        app = FastAPI()
        app.include_router(provenance_router)

        async def _override_session():
            yield self.fake_session

        app.dependency_overrides[get_session] = _override_session
        self.client = TestClient(app)

    def test_verify_offer_101_pending_evidence_stays_pending(self) -> None:
        response = self.client.get("/verify/demo-101")
        self.assertEqual(response.status_code, 200)
        data = response.json()

        self.assertEqual(data["offer_id"], 101)
        self.assertEqual(data["public_provenance_id"], "demo-101")
        self.assertEqual(data["artisan_name"], "Ravi Weavers")
        self.assertEqual(data["craft_name"], "Banarasi Saree")
        self.assertEqual(data["seller_status"], "approved")
        self.assertEqual(data["product_evidence_status"], "pending")
        self.assertEqual(data["evidence_label"], "pending")
        self.assertEqual(data["evidence_summary"], "Not yet reviewed")
        self.assertIs(data["is_purchasable"], True)
        self.assertEqual(data["availability_status"], "available")
        self.assertIs(data["is_demo"], True)
        self.assertIn("does not certify authenticity", data["disclaimer"].lower())

        for forbidden_key in (
            "email",
            "password_hash",
            "credential_summary",
            "reviewer_id",
            "review_reason",
        ):
            self.assertNotIn(forbidden_key, data)

    def test_verify_offer_102_maps_reviewed_to_demo_reviewed_label(self) -> None:
        response = self.client.get("/verify/demo-102")
        self.assertEqual(response.status_code, 200)
        data = response.json()

        self.assertEqual(data["offer_id"], 102)
        self.assertEqual(data["product_evidence_status"], "reviewed")
        self.assertEqual(data["evidence_label"], "demo-reviewed")
        self.assertEqual(
            data["evidence_summary"], "Synthetic loom inspection photos reviewed"
        )
        self.assertIs(data["is_demo"], True)

    def test_pending_and_rejected_sellers_mark_offer_unavailable_while_preserving_history(
        self,
    ) -> None:
        pending_res = self.client.get("/verify/demo-103")
        self.assertEqual(pending_res.status_code, 200)
        pending_data = pending_res.json()
        self.assertEqual(pending_data["seller_status"], "pending")
        self.assertIs(pending_data["is_purchasable"], False)
        self.assertEqual(
            pending_data["availability_status"], "unavailable_seller_pending"
        )
        self.assertIn("not currently purchasable", pending_data["status_notice"].lower())

        rejected_res = self.client.get("/verify/demo-104")
        self.assertEqual(rejected_res.status_code, 200)
        rejected_data = rejected_res.json()
        self.assertEqual(rejected_data["seller_status"], "rejected")
        self.assertIs(rejected_data["is_purchasable"], False)
        self.assertEqual(
            rejected_data["availability_status"], "revoked_seller_rejected"
        )
        self.assertEqual(rejected_data["product_evidence_status"], "reviewed")
        self.assertEqual(rejected_data["evidence_label"], "demo-reviewed")
        self.assertIn("rejected or revoked", rejected_data["status_notice"].lower())
        self.assertIs(rejected_data["is_demo"], True)

    def test_verify_missing_or_blank_public_id_returns_404(self) -> None:
        self.assertEqual(self.client.get("/verify/does-not-exist").status_code, 404)
        self.assertEqual(self.client.get("/verify/%20%20%20").status_code, 404)

    def test_verify_qr_returns_valid_png_and_ignores_untrusted_host_header(self) -> None:
        with patch.dict(
            os.environ, {"PUBLIC_BASE_URL": "https://demo.heritagesetu.in"}
        ):
            with patch(
                "app.services.provenance_service.generate_qr_png",
                wraps=generate_qr_png,
            ) as mock_qr:
                response = self.client.get(
                    "/verify/demo-101/qr",
                    headers={"Host": "evil-attacker.example.com"},
                )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["content-type"], "image/png")
        self.assertTrue(response.content.startswith(b"\x89PNG\r\n\x1a\n"))
        mock_qr.assert_called_once_with("https://demo.heritagesetu.in/verify/demo-101")

    def test_verify_qr_missing_offer_returns_404(self) -> None:
        self.assertEqual(self.client.get("/verify/does-not-exist/qr").status_code, 404)

    def test_qr_url_requires_public_base_url_in_deployed_env_and_allows_local_fallback(
        self,
    ) -> None:
        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop("PUBLIC_BASE_URL", None)
            os.environ.pop("APP_ENV", None)
            os.environ.pop("ENVIRONMENT", None)
            self.assertEqual(
                build_provenance_url("demo-101"),
                "http://localhost:5173/verify/demo-101",
            )
            self.assertEqual(
                build_provenance_url("demo-101", base_url="http://localhost:5173/"),
                "http://localhost:5173/verify/demo-101",
            )

        with patch.dict(os.environ, {"APP_ENV": "production"}, clear=False):
            os.environ.pop("PUBLIC_BASE_URL", None)
            res = self.client.get("/verify/demo-101/qr")
            self.assertEqual(res.status_code, 500)

        with patch.dict(
            os.environ,
            {
                "APP_ENV": "production",
                "PUBLIC_BASE_URL": "https://demo.heritagesetu.in/",
            },
        ):
            target_url = build_provenance_url("demo-101")
        self.assertEqual(target_url, "https://demo.heritagesetu.in/verify/demo-101")
        self.assertTrue(generate_qr_png(target_url).startswith(b"\x89PNG\r\n\x1a\n"))

        # Live os.environ override must win even if cached settings came from a local .env
        with patch(
            "app.services.provenance_service.settings",
            SimpleNamespace(app_env="development", public_base_url="http://localhost:8000"),
        ):
            with patch.dict(
                os.environ,
                {"PUBLIC_BASE_URL": "https://override.heritagesetu.in"},
                clear=False,
            ):
                self.assertEqual(
                    build_provenance_url("demo-101"),
                    "https://override.heritagesetu.in/verify/demo-101",
                )


class TestPhase2ContractSchemas(unittest.TestCase):
    """Verify strict contract constraints on seller and admin Pydantic schemas."""

    def test_seller_offer_create_validates_whole_inr_and_stock(self) -> None:
        valid = SellerOfferCreate(
            design_id=10,
            title="Banarasi Saree",
            material="Silk",
            price_inr=2000,
            stock=3,
            evidence_summary="Sample evidence",
        )
        self.assertEqual(valid.price_inr, 2000)
        self.assertEqual(valid.stock, 3)

        with self.assertRaises(ValidationError):
            SellerOfferCreate(
                design_id=10,
                title="Banarasi Saree",
                material="Silk",
                price_inr=0,
                stock=3,
            )

        with self.assertRaises(ValidationError):
            SellerOfferCreate(
                design_id=10,
                title="Banarasi Saree",
                material="Silk",
                price_inr=2000,
                stock=-1,
            )

    def test_seller_profile_update_forbids_status_injection(self) -> None:
        with self.assertRaises(ValidationError):
            SellerProfileUpdate(verification_status="approved")  # type: ignore[call-arg]

    def test_admin_verify_requests_enforce_allowed_statuses_and_reason(self) -> None:
        seller_ok = AdminSellerVerifyRequest(
            status="approved", reason="Synthetic demo credentials reviewed"
        )
        self.assertEqual(seller_ok.status, "approved")

        offer_ok = AdminOfferVerifyRequest(
            status="reviewed", reason="Synthetic evidence checked"
        )
        self.assertEqual(offer_ok.status, "reviewed")

        with self.assertRaises(ValidationError):
            AdminSellerVerifyRequest(status="pending", reason="Cannot revert")  # type: ignore[arg-type]

        with self.assertRaises(ValidationError):
            AdminOfferVerifyRequest(status="approved", reason="Wrong enum")  # type: ignore[arg-type]

        with self.assertRaises(ValidationError):
            AdminOfferVerifyRequest(status="reviewed", reason="   ")


if __name__ == "__main__":
    unittest.main()
