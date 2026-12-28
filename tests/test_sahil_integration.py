import os
import tempfile
import unittest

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
    """End-to-end integration tests for seller, admin, provenance, and offer 101 flow."""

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

    async def test_seller_admin_and_offer_101_end_to_end_workflow(self) -> None:
        pending_token = await self._login(
            "kashi.pending.demo@example.com", SYNTHETIC_DEMO_PASSWORD, "seller"
        )
        ravi_token = await self._login(
            "ravi.weavers.demo@example.com", SYNTHETIC_DEMO_PASSWORD, "seller"
        )
        consumer_token = await self._login(
            "asha.buyer.demo@example.com", SYNTHETIC_DEMO_PASSWORD, "consumer"
        )
        admin_token = await self._login(
            settings.demo_admin_email, settings.demo_admin_password, "admin"
        )

        # 1. Pending seller can view/edit profile (without status escalation) but cannot publish
        me_res = await self.client.get(
            "/seller/me", headers={"Authorization": f"Bearer {pending_token}"}
        )
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.json()["verification_status"], "pending")
        self.assertNotIn("password_hash", me_res.json())

        escalation_res = await self.client.patch(
            "/seller/me",
            headers={"Authorization": f"Bearer {pending_token}"},
            json={"verification_status": "approved"},
        )
        self.assertEqual(escalation_res.status_code, 422)

        patch_me_res = await self.client.patch(
            "/seller/me",
            headers={"Authorization": f"Bearer {pending_token}"},
            json={"personal_story": "Updated collective story"},
        )
        self.assertEqual(patch_me_res.status_code, 200)
        self.assertEqual(patch_me_res.json()["personal_story"], "Updated collective story")

        blocked_offer_res = await self.client.post(
            "/seller/offers",
            headers={"Authorization": f"Bearer {pending_token}"},
            json={
                "design_id": 10,
                "title": "Banarasi Saree",
                "material": "Silk",
                "price_inr": 2100,
                "stock": 2,
                "evidence_summary": "Sample evidence",
            },
        )
        self.assertEqual(blocked_offer_res.status_code, 403)

        # 2. Admin routes reject unauthenticated / non-admin tokens
        self.assertEqual((await self.client.get("/admin/sellers/pending")).status_code, 401)
        self.assertEqual(
            (
                await self.client.get(
                    "/admin/sellers/pending",
                    headers={"Authorization": f"Bearer {ravi_token}"},
                )
            ).status_code,
            403,
        )

        # 3. Admin inspects and approves seller 3; offer 103 MUST remain pending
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
            json={
                "status": "approved",
                "reason": "Synthetic demo credentials reviewed",
            },
        )
        self.assertEqual(approve_res.status_code, 200)
        self.assertEqual(approve_res.json()["verification_status"], "approved")
        self.assertEqual(approve_res.json()["reviewer_id"], settings.demo_admin_email)
        self.assertIsNotNone(approve_res.json()["reviewed_at"])

        verify_103 = await self.client.get("/verify/demo-103")
        self.assertEqual(verify_103.status_code, 200)
        self.assertEqual(verify_103.json()["seller_status"], "approved")
        self.assertEqual(verify_103.json()["product_evidence_status"], "pending")

        # 4. Newly approved seller 3 publishes and updates an offer; seller 1 gets 403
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

        self.assertEqual(
            (
                await self.client.patch(
                    f"/seller/offers/{new_offer_id}",
                    headers={"Authorization": f"Bearer {ravi_token}"},
                    json={"stock": 1},
                )
            ).status_code,
            403,
        )

        patch_offer_res = await self.client.patch(
            f"/seller/offers/{new_offer_id}",
            headers={"Authorization": f"Bearer {pending_token}"},
            json={"stock": 6, "price_inr": 2500},
        )
        self.assertEqual(patch_offer_res.status_code, 200)
        self.assertEqual(patch_offer_res.json()["stock"], 6)
        self.assertEqual(patch_offer_res.json()["price_inr"], 2500)

        # 5. Contract Offer 101 flow: order -> seller order view (no PII) -> provenance -> QR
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
            "/seller/orders",
            headers={"Authorization": f"Bearer {ravi_token}"},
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

        verify_101 = await self.client.get("/verify/demo-101")
        self.assertEqual(verify_101.status_code, 200)
        v101_data = verify_101.json()
        self.assertEqual(v101_data["offer_id"], 101)
        self.assertEqual(v101_data["artisan_name"], "Ravi Weavers")
        self.assertEqual(v101_data["craft_name"], "Banarasi Saree")
        self.assertEqual(v101_data["seller_status"], "approved")
        self.assertEqual(v101_data["product_evidence_status"], "pending")
        self.assertEqual(v101_data["evidence_label"], "pending")
        self.assertIs(v101_data["is_demo"], True)
        for private_key in (
            "email",
            "password_hash",
            "credential_summary",
            "reviewer_id",
            "review_reason",
        ):
            self.assertNotIn(private_key, v101_data)

        qr_res = await self.client.get("/verify/demo-101/qr")
        self.assertEqual(qr_res.status_code, 200)
        self.assertEqual(qr_res.headers["content-type"], "image/png")
        self.assertTrue(qr_res.content.startswith(b"\x89PNG\r\n\x1a\n"))

        # 6. Admin reviews offer 101 -> public provenance reflects demo-reviewed
        review_101 = await self.client.patch(
            "/admin/offers/101/verify",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"status": "reviewed", "reason": "Synthetic demo evidence reviewed"},
        )
        self.assertEqual(review_101.status_code, 200)
        self.assertEqual(review_101.json()["product_evidence_status"], "reviewed")
        self.assertEqual(review_101.json()["evidence_label"], "demo-reviewed")
        self.assertIs(review_101.json()["is_demo"], True)

        verify_101_after = await self.client.get("/verify/demo-101")
        self.assertEqual(verify_101_after.status_code, 200)
        self.assertEqual(verify_101_after.json()["product_evidence_status"], "reviewed")
        self.assertEqual(verify_101_after.json()["evidence_label"], "demo-reviewed")


if __name__ == "__main__":
    unittest.main()
