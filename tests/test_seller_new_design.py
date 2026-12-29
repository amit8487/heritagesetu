from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.config import Settings, settings
from app.core.security import create_access_token, decode_access_token
import app.database as db_module
from app.main import create_app
from app.models import ProductOffer
from app.seed import SYNTHETIC_DEMO_PASSWORD, seed_demo_data

_TEST_ADMIN_EMAIL = "new-design-test-admin@example.com"
_TEST_ADMIN_PASSWORD = "synthetic-new-design-admin-password"

_VALID_PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n"
    b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    b"\x00\x00\x00\x0cIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q"
    b"\x00\x00\x00\x00IEND\xaeB`\x82"
)


class SellerNewDesignWorkflowTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_path = Path(self.temp_dir.name) / "new_design_test.db"
        self.upload_dir = Path(self.temp_dir.name) / "uploads"

        self.test_engine = create_async_engine(
            f"sqlite+aiosqlite:///{self.db_path}",
            echo=False,
        )

        @event.listens_for(self.test_engine.sync_engine, "connect")
        def _fk_on(dbapi_connection, _record) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        self.test_session_factory = async_sessionmaker(
            bind=self.test_engine,
            class_=AsyncSession,
            expire_on_commit=False,
        )
        self.orig_engine = db_module.engine
        self.orig_factory = db_module.async_session_factory
        db_module.engine = self.test_engine
        db_module.async_session_factory = self.test_session_factory

        async with self.test_engine.begin() as conn:
            await conn.run_sync(SQLModel.metadata.create_all)
            await conn.run_sync(db_module.ensure_artisan_profile_image_column_sync)
            await conn.run_sync(db_module.ensure_product_offer_extensions_sync)
            await conn.run_sync(db_module.ensure_craft_design_extensions_sync)

        async with self.test_session_factory() as session:
            await seed_demo_data(session)
            await session.commit()

        self.app_settings = self._make_app_settings()
        # Login and authorization import the same shared settings instance.
        for field in ("demo_admin_email", "demo_admin_password"):
            admin_patch = patch.object(settings, field, getattr(self.app_settings, field))
            admin_patch.start()
            self.addCleanup(admin_patch.stop)
        self.app = create_app(self.app_settings)
        self.client = AsyncClient(
            transport=ASGITransport(app=self.app),
            base_url="http://testserver",
        )

    async def asyncTearDown(self) -> None:
        await self.client.aclose()
        db_module.engine = self.orig_engine
        db_module.async_session_factory = self.orig_factory
        await self.test_engine.dispose()
        self.temp_dir.cleanup()

    def _make_app_settings(self) -> Settings:
        return Settings(
            app_env="development",
            upload_dir=str(self.upload_dir),
            demo_admin_email=_TEST_ADMIN_EMAIL,
            demo_admin_password=_TEST_ADMIN_PASSWORD,
            _env_file=None,
        )

    async def test_admin_credentials_are_isolated_from_environment(self) -> None:
        ambient_email = "ambient-new-design-admin@example.com"
        ambient_password = "synthetic-ambient-new-design-password"
        with patch.dict(
            "os.environ",
            {"DEMO_ADMIN_EMAIL": ambient_email, "DEMO_ADMIN_PASSWORD": ambient_password},
        ):
            isolated_settings = self._make_app_settings()

        self.assertEqual(isolated_settings.demo_admin_email, _TEST_ADMIN_EMAIL)
        self.assertEqual(isolated_settings.demo_admin_password, _TEST_ADMIN_PASSWORD)
        token = await self._login(
            isolated_settings.demo_admin_email,
            isolated_settings.demo_admin_password,
            "admin",
        )
        claims = decode_access_token(token)
        self.assertEqual(claims["sub"], _TEST_ADMIN_EMAIL)
        self.assertEqual(claims["role"], "admin")
        authorized = await self.client.get(
            "/admin/designs/pending", headers={"Authorization": f"Bearer {token}"}
        )
        self.assertEqual(authorized.status_code, 200)

        for email, password in (
            (ambient_email, _TEST_ADMIN_PASSWORD),
            (_TEST_ADMIN_EMAIL, ambient_password),
            (ambient_email, ambient_password),
        ):
            with self.subTest(email=email):
                rejected = await self.client.post(
                    "/auth/login",
                    json={"email": email, "password": password, "role": "admin"},
                )
                self.assertEqual(rejected.status_code, 401)

        foreign_token = create_access_token(ambient_email, "admin")
        rejected_subject = await self.client.get(
            "/admin/designs/pending",
            headers={"Authorization": f"Bearer {foreign_token}"},
        )
        self.assertEqual(rejected_subject.status_code, 401)

    async def _login(self, email: str, password: str, role: str) -> str:
        res = await self.client.post(
            "/auth/login",
            json={"email": email, "password": password, "role": role},
        )
        self.assertEqual(res.status_code, 200)
        return res.json()["access_token"]

    async def test_submit_new_design_with_photos_admin_approval_and_gating(self) -> None:
        seller_token = await self._login(
            "ravi.weavers.demo@example.com", SYNTHETIC_DEMO_PASSWORD, "seller"
        )
        consumer_token = await self._login(
            "asha.buyer.demo@example.com", SYNTHETIC_DEMO_PASSWORD, "consumer"
        )
        admin_token = await self._login(
            self.app_settings.demo_admin_email,
            self.app_settings.demo_admin_password,
            "admin",
        )
        seller_headers = {"Authorization": f"Bearer {seller_token}"}
        consumer_headers = {"Authorization": f"Bearer {consumer_token}"}
        admin_headers = {"Authorization": f"Bearer {admin_token}"}

        payload = {
            "design_name": "Meenakari Kadwa Paithani-Border Banarasi Saree",
            "craft_name": "Banarasi Saree",
            "district": "Varanasi",
            "description": "Handloom mulberry silk weave with hand-interlocked meenakari floral motifs.",
            "material": "Pure Mulberry Silk & Zari",
            "price_inr": 6500,
            "stock": 2,
            "evidence_summary": "Workshop pit-loom weave documentation prepared.",
        }

        # 1. Approved seller submits new craft design + initial offer -> 201 Created
        res = await self.client.post(
            "/seller/products/new",
            headers=seller_headers,
            json=payload,
        )
        self.assertEqual(res.status_code, 201)
        body = res.json()
        design_id = body["design"]["design_id"]
        offer_id = body["offer"]["offer_id"]
        self.assertEqual(body["design"]["review_status"], "pending")
        self.assertEqual(body["offer"]["product_evidence_status"], "pending")
        self.assertEqual(body["offer"]["design_review_status"], "pending")

        # 2. Seller can attach 2 photos to the new offer via Prompt 6 gallery API
        for idx in range(2):
            up = await self.client.post(
                f"/seller/offers/{offer_id}/images",
                headers=seller_headers,
                files={"file": (f"photo-{idx}.png", _VALID_PNG_BYTES, "image/png")},
            )
            self.assertEqual(up.status_code, 201)
            self.assertEqual(len(up.json()["images"]), idx + 1)

        # 3. Before admin approval: hidden from public catalog & direct POST /orders fails
        designs_before = await self.client.get("/designs")
        self.assertEqual(designs_before.status_code, 200)
        self.assertFalse(any(d["design_id"] == design_id for d in designs_before.json()))
        self.assertEqual((await self.client.get(f"/designs/{design_id}")).status_code, 404)
        self.assertEqual(
            (await self.client.get(f"/designs/{design_id}/offers")).status_code, 404
        )
        self.assertEqual((await self.client.get(f"/offers/{offer_id}")).status_code, 404)

        blocked_order = await self.client.post(
            "/orders",
            headers=consumer_headers,
            json={"items": [{"offer_id": offer_id, "quantity": 1}]},
        )
        self.assertEqual(blocked_order.status_code, 404)
        async with self.test_session_factory() as session:
            offer_row = await session.get(ProductOffer, offer_id)
            self.assertEqual(offer_row.stock, 2)

        # Owning seller STILL sees offer in GET /seller/offers with design_review_status="pending"
        seller_offers = await self.client.get("/seller/offers", headers=seller_headers)
        matched = next(
            o for o in seller_offers.json()["items"] if o["offer_id"] == offer_id
        )
        self.assertEqual(matched["design_review_status"], "pending")

        # 4. Duplicate submission with normalized same name/craft/district -> 409 Conflict
        dup_res = await self.client.post(
            "/seller/products/new",
            headers=seller_headers,
            json={
                **payload,
                "design_name": "  meenakari kadwa   paithani-border banarasi saree ",
            },
        )
        self.assertEqual(dup_res.status_code, 409)
        self.assertIn(f"Design #{design_id}", dup_res.json()["detail"])

        # Curated design duplicate (Banarasi Saree, Varanasi) -> 409 Conflict
        curated_dup = await self.client.post(
            "/seller/products/new",
            headers=seller_headers,
            json={**payload, "design_name": "Banarasi Saree"},
        )
        self.assertEqual(curated_dup.status_code, 409)

        # 5. Admin inspects Pending Designs queue & approves the design (evidence stays pending!)
        pending_q = await self.client.get("/admin/designs/pending", headers=admin_headers)
        self.assertEqual(pending_q.status_code, 200)
        self.assertTrue(
            any(item["design_id"] == design_id for item in pending_q.json()["items"])
        )

        verify_res = await self.client.patch(
            f"/admin/designs/{design_id}/verify",
            headers=admin_headers,
            json={"status": "approved", "reason": "Verified original Banarasi variation."},
        )
        self.assertEqual(verify_res.status_code, 200)
        self.assertEqual(verify_res.json()["review_status"], "approved")

        # Public GET /designs and GET /offers/{offer_id} now work; evidence stays pending
        designs_after = await self.client.get("/designs")
        self.assertTrue(any(d["design_id"] == design_id for d in designs_after.json()))
        pub_offer = await self.client.get(f"/offers/{offer_id}")
        self.assertEqual(pub_offer.status_code, 200)
        self.assertEqual(pub_offer.json()["product_evidence_status"], "pending")

        # Order succeeds now that design is approved, seller approved, listed, stock > 0
        ok_order = await self.client.post(
            "/orders",
            headers=consumer_headers,
            json={"items": [{"offer_id": offer_id, "quantity": 1}]},
        )
        self.assertEqual(ok_order.status_code, 201)

    async def test_authorization_rejection_and_rejected_design_stays_hidden(self) -> None:
        pending_token = await self._login(
            "kashi.pending.demo@example.com", SYNTHETIC_DEMO_PASSWORD, "seller"
        )
        consumer_token = await self._login(
            "asha.buyer.demo@example.com", SYNTHETIC_DEMO_PASSWORD, "consumer"
        )
        seller_token = await self._login(
            "ravi.weavers.demo@example.com", SYNTHETIC_DEMO_PASSWORD, "seller"
        )
        admin_token = await self._login(
            self.app_settings.demo_admin_email,
            self.app_settings.demo_admin_password,
            "admin",
        )

        body = {
            "design_name": "Distinct Silver Zari Tissue Saree",
            "craft_name": "Banarasi Saree",
            "district": "Varanasi",
            "description": "Lightweight silk tissue weave crafted for festive zari borders.",
            "material": "Silk Tissue",
            "price_inr": 5200,
            "stock": 1,
        }

        self.assertEqual(
            (await self.client.post("/seller/products/new", json=body)).status_code, 401
        )
        self.assertEqual(
            (
                await self.client.post(
                    "/seller/products/new",
                    headers={"Authorization": f"Bearer {consumer_token}"},
                    json=body,
                )
            ).status_code,
            403,
        )
        self.assertEqual(
            (
                await self.client.post(
                    "/seller/products/new",
                    headers={"Authorization": f"Bearer {pending_token}"},
                    json=body,
                )
            ).status_code,
            403,
        )

        # Unknown craft category -> 422
        bad_craft = await self.client.post(
            "/seller/products/new",
            headers={"Authorization": f"Bearer {seller_token}"},
            json={**body, "craft_name": "Imaginary Plastic Craft"},
        )
        self.assertEqual(bad_craft.status_code, 422)

        # Submit valid design then admin rejects it -> stays hidden & seller sees reason
        created = await self.client.post(
            "/seller/products/new",
            headers={"Authorization": f"Bearer {seller_token}"},
            json=body,
        )
        self.assertEqual(created.status_code, 201)
        design_id = created.json()["design"]["design_id"]
        offer_id = created.json()["offer"]["offer_id"]

        rej = await self.client.patch(
            f"/admin/designs/{design_id}/verify",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"status": "rejected", "reason": "Insufficient regional design detail."},
        )
        self.assertEqual(rej.status_code, 200)
        self.assertEqual(rej.json()["review_status"], "rejected")
        self.assertEqual((await self.client.get(f"/designs/{design_id}")).status_code, 404)

        seller_list = await self.client.get(
            "/seller/offers",
            headers={"Authorization": f"Bearer {seller_token}"},
        )
        matched = next(o for o in seller_list.json()["items"] if o["offer_id"] == offer_id)
        self.assertEqual(matched["design_review_status"], "rejected")
        self.assertEqual(
            matched["design_review_reason"], "Insufficient regional design detail."
        )

    async def test_idempotent_sqlite_migration_for_craft_designs(self) -> None:
        legacy_db = Path(self.temp_dir.name) / "legacy_designs.db"
        conn = sqlite3.connect(str(legacy_db))
        try:
            conn.execute(
                """
                CREATE TABLE artisans (
                    artisan_id INTEGER PRIMARY KEY,
                    public_id VARCHAR(36) NOT NULL,
                    name VARCHAR(120) NOT NULL,
                    email VARCHAR(255) NOT NULL,
                    password_hash TEXT NOT NULL,
                    district VARCHAR(120) NOT NULL,
                    craft VARCHAR(120) NOT NULL,
                    verification_status VARCHAR(20) NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE craft_designs (
                    design_id INTEGER PRIMARY KEY,
                    craft_name VARCHAR(150) NOT NULL,
                    district VARCHAR(120) NOT NULL,
                    description TEXT NOT NULL,
                    cultural_story TEXT NOT NULL,
                    source_references JSON NOT NULL
                )
                """
            )
            conn.execute(
                "INSERT INTO craft_designs VALUES (10, 'Banarasi Saree', 'Varanasi', 'desc', 'story', '[]')"
            )
            conn.commit()
        finally:
            conn.close()

        legacy_engine = create_async_engine(f"sqlite+aiosqlite:///{legacy_db}", echo=False)
        try:
            async with legacy_engine.begin() as async_conn:
                first = await async_conn.run_sync(
                    db_module.ensure_craft_design_extensions_sync
                )
                second = await async_conn.run_sync(
                    db_module.ensure_craft_design_extensions_sync
                )
            self.assertTrue(first)
            self.assertFalse(second)
        finally:
            await legacy_engine.dispose()

        verify_conn = sqlite3.connect(str(legacy_db))
        try:
            row = verify_conn.execute(
                "SELECT design_id, review_status, submitted_by_artisan_public_id FROM craft_designs WHERE design_id = 10"
            ).fetchone()
            self.assertEqual(row, (10, "approved", None))
        finally:
            verify_conn.close()
