import os
import tempfile
import unittest
from unittest.mock import patch

from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.config import settings
import app.database as db_module
from app.main import app as fastapi_app
from app.seed import SYNTHETIC_DEMO_PASSWORD, seed_demo_data


class SahilIntegrationTests(unittest.IsolatedAsyncioTestCase):
    """End-to-end SQLite integration tests for seller, admin, provenance, and dashboard APIs."""

    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_path = os.path.join(self.temp_dir.name, "sahil_integration.db")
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

        async with self.test_session_factory() as session:
            await seed_demo_data(session)

        self.client = AsyncClient(
            transport=ASGITransport(app=fastapi_app),
            base_url="http://testserver",
        )

    async def asyncTearDown(self) -> None:
        await self.client.aclose()
        db_module.engine = self.orig_engine
        db_module.async_session_factory = self.orig_factory
        await self.test_engine.dispose()
        self.temp_dir.cleanup()

    async def _login(self, email: str, password: str, role: str) -> str:
        res = await self.client.post(
            "/auth/login",
            json={"email": email, "password": password, "role": role},
        )
        self.assertEqual(res.status_code, 200, res.text)
        return res.json()["access_token"]

    async def test_existing_routes_and_scalar_preserved(self) -> None:
        self.assertEqual((await self.client.get("/heritagesetu/new")).status_code, 200)
        self.assertEqual((await self.client.get("/heritagesetu/sahil")).status_code, 200)
        self.assertEqual((await self.client.get("/scalar")).status_code, 200)

    async def test_seller_admin_dashboard_and_reverification_workflow(self) -> None:
        pending_token = await self._login(
            "kashi.pending.demo@example.com", SYNTHETIC_DEMO_PASSWORD, "seller"
        )
        ravi_token = await self._login(
            "ravi.weavers.demo@example.com", SYNTHETIC_DEMO_PASSWORD, "seller"
        )
        sharma_token = await self._login(
            "sharma.handloom.demo@example.com", SYNTHETIC_DEMO_PASSWORD, "seller"
        )
        consumer_token = await self._login(
            "asha.buyer.demo@example.com", SYNTHETIC_DEMO_PASSWORD, "consumer"
        )
        admin_token = await self._login(
            settings.demo_admin_email, settings.demo_admin_password, "admin"
        )

        # 1. Pending seller can inspect own offers via GET /seller/offers, cannot publish new ones
        own_offers_res = await self.client.get(
            "/seller/offers", headers={"Authorization": f"Bearer {pending_token}"}
        )
        self.assertEqual(own_offers_res.status_code, 200)
        self.assertEqual(own_offers_res.json()["total"], 1)
        self.assertEqual(own_offers_res.json()["items"][0]["offer_id"], 103)

        # 2. Pending seller provenance explicitly shows unavailable / not purchasable
        v103 = await self.client.get("/verify/demo-103")
        self.assertEqual(v103.status_code, 200)
        self.assertEqual(v103.json()["seller_status"], "pending")
        self.assertIs(v103.json()["is_purchasable"], False)
        self.assertEqual(v103.json()["availability_status"], "unavailable_seller_pending")

        blocked_offer = await self.client.post(
            "/seller/offers",
            headers={"Authorization": f"Bearer {pending_token}"},
            json={
                "design_id": 10,
                "title": "Banarasi Saree",
                "material": "Silk",
                "price_inr": 2100,
                "stock": 2,
            },
        )
        self.assertEqual(blocked_offer.status_code, 403)

        # 3. Admin pending offer queue lists pending offers (101, 103) and excludes reviewed (102)
        pending_queue = await self.client.get(
            "/admin/offers/pending",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(pending_queue.status_code, 200)
        self.assertEqual(
            [item["offer_id"] for item in pending_queue.json()["items"]], [101, 103]
        )

        # 4. Admin inspects pending seller by UUID and approves; offer 103 remains pending
        pending_list = await self.client.get(
            "/admin/sellers/pending",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(pending_list.status_code, 200)
        kashi_uid = "33333333-3333-4333-8333-333333333303"
        self.assertEqual([s["public_id"] for s in pending_list.json()], [kashi_uid])

        detail_res = await self.client.get(
            f"/admin/sellers/{kashi_uid}",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(detail_res.status_code, 200)
        self.assertNotIn("password_hash", detail_res.json())
        self.assertNotIn("artisan_id", detail_res.json())

        approve_res = await self.client.patch(
            f"/admin/sellers/{kashi_uid}/verify",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"status": "approved", "reason": "Synthetic demo credentials reviewed"},
        )
        self.assertEqual(approve_res.status_code, 200)
        self.assertEqual(approve_res.json()["public_id"], kashi_uid)
        v103_after = await self.client.get("/verify/demo-103")
        self.assertEqual(v103_after.json()["seller_status"], "approved")
        self.assertEqual(v103_after.json()["product_evidence_status"], "pending")
        self.assertIs(v103_after.json()["is_purchasable"], True)

        # 5. Newly approved seller 3 publishes an offer using UUID response
        create_res = await self.client.post(
            "/seller/offers",
            headers={"Authorization": f"Bearer {pending_token}"},
            json={
                "design_id": 10,
                "title": "Banarasi Brocade Saree",
                "material": "Silk",
                "price_inr": 2300,
                "stock": 4,
                "evidence_summary": "Sample loom evidence",
            },
        )
        self.assertEqual(create_res.status_code, 201)
        created_offer = create_res.json()
        self.assertEqual(created_offer["artisan_public_id"], kashi_uid)
        self.assertNotIn("artisan_id", created_offer)
        self.assertEqual(created_offer["product_evidence_status"], "pending")
        new_offer_id = created_offer["offer_id"]

        # 6. Reviewed offer 102 keeps reviewed status on price/stock edit, resets on material edit
        price_edit = await self.client.patch(
            "/seller/offers/102",
            headers={"Authorization": f"Bearer {sharma_token}"},
            json={"price_inr": 2450, "stock": 6},
        )
        self.assertEqual(price_edit.status_code, 200)
        self.assertEqual(price_edit.json()["product_evidence_status"], "reviewed")

        material_edit = await self.client.patch(
            "/seller/offers/102",
            headers={"Authorization": f"Bearer {sharma_token}"},
            json={"material": "Art Silk"},
        )
        self.assertEqual(material_edit.status_code, 200)
        self.assertEqual(material_edit.json()["product_evidence_status"], "pending")
        self.assertIsNone(material_edit.json()["reviewed_at"])

        # Offer 102 re-appears in GET /admin/offers/pending after material change
        pending_queue_after = await self.client.get(
            "/admin/offers/pending",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(
            [item["offer_id"] for item in pending_queue_after.json()["items"]],
            [101, 102, 103, new_offer_id],
        )

        # 7. Offer 101 order -> seller orders (no PII) -> QR PNG with trusted PUBLIC_BASE_URL
        order_res = await self.client.post(
            "/orders",
            headers={"Authorization": f"Bearer {consumer_token}"},
            json={"items": [{"offer_id": 101, "quantity": 2}]},
        )
        self.assertEqual(order_res.status_code, 201, order_res.text)
        order_data = order_res.json()
        self.assertEqual(order_data["total_inr"], 4000)
        ravi_uid = "11111111-1111-4111-8111-111111111101"
        self.assertEqual(order_data["items"][0]["artisan_public_id"], ravi_uid)
        self.assertNotIn("artisan_id", order_data["items"][0])

        seller_orders_res = await self.client.get(
            "/seller/orders", headers={"Authorization": f"Bearer {ravi_token}"}
        )
        self.assertEqual(seller_orders_res.status_code, 200)
        seller_orders = seller_orders_res.json()
        self.assertEqual(seller_orders["artisan_public_id"], ravi_uid)
        self.assertNotIn("artisan_id", seller_orders)
        self.assertEqual(len(seller_orders["items"]), 1)
        line_item = seller_orders["items"][0]
        self.assertEqual(line_item["offer_id"], 101)
        self.assertEqual(line_item["quantity"], 2)
        self.assertEqual(line_item["unit_price_inr"], 2000)
        self.assertEqual(line_item["line_total_inr"], 4000)
        for pii_field in ("consumer_id", "consumer_name", "consumer_email"):
            self.assertNotIn(pii_field, line_item)

        with patch.dict(
            os.environ, {"PUBLIC_BASE_URL": "https://demo.heritagesetu.in"}
        ):
            qr_res = await self.client.get("/verify/demo-101/qr")
        self.assertEqual(qr_res.status_code, 200)
        self.assertTrue(qr_res.content.startswith(b"\x89PNG\r\n\x1a\n"))

        # 8. Approved seller 1 edits personal_story (stays approved), then credentials (resets pending)
        story_edit = await self.client.patch(
            "/seller/me",
            headers={"Authorization": f"Bearer {ravi_token}"},
            json={"personal_story": "Updated personal story"},
        )
        self.assertEqual(story_edit.status_code, 200)
        self.assertEqual(story_edit.json()["verification_status"], "approved")

        cred_edit = await self.client.patch(
            "/seller/me",
            headers={"Authorization": f"Bearer {ravi_token}"},
            json={"credential_summary": "Updated GI registration summary"},
        )
        self.assertEqual(cred_edit.status_code, 200)
        self.assertEqual(cred_edit.json()["verification_status"], "pending")
        self.assertIsNone(cred_edit.json()["reviewed_at"])

        # Once reset to pending, Ravi cannot publish a new offer
        blocked_after_reset = await self.client.post(
            "/seller/offers",
            headers={"Authorization": f"Bearer {ravi_token}"},
            json={
                "design_id": 10,
                "title": "New Banarasi Saree",
                "material": "Silk",
                "price_inr": 2600,
                "stock": 2,
            },
        )
        self.assertEqual(blocked_after_reset.status_code, 403)


if __name__ == "__main__":
    unittest.main()
