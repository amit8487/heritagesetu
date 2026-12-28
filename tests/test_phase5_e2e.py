import os
import tempfile
import unittest

from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

import app.database as db_module
from app.core.config import settings
from app.main import app as fastapi_app
from app.seed import SYNTHETIC_DEMO_PASSWORD, seed_demo_data


class Phase5EndToEndTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_path = os.path.join(self.temp_dir.name, "phase5_e2e.db")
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
        self.orig_flags = (
            settings.adaption_enabled,
            settings.enable_external_llm,
            settings.enable_external_embeddings,
            settings.chroma_persist_dir,
        )
        settings.adaption_enabled = False
        settings.enable_external_llm = False
        settings.enable_external_embeddings = False
        settings.chroma_persist_dir = os.path.join(self.temp_dir.name, "rag_index")
        db_module.engine = self.test_engine
        db_module.async_session_factory = self.test_session_factory

        import app.models  # noqa: F401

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
        (
            settings.adaption_enabled,
            settings.enable_external_llm,
            settings.enable_external_embeddings,
            settings.chroma_persist_dir,
        ) = self.orig_flags
        db_module.engine = self.orig_engine
        db_module.async_session_factory = self.orig_factory
        await self.test_engine.dispose()
        self.temp_dir.cleanup()

    async def _login(self, email: str, password: str, role: str) -> str:
        res = await self.client.post(
            "/auth/login",
            json={"email": email, "password": password, "role": role},
        )
        self.assertEqual(res.status_code, 200)
        return res.json()["access_token"]

    async def test_1_seller_approval_does_not_certify_product_offer(self) -> None:
        reg = await self.client.post(
            "/auth/register/seller",
            json={
                "name": "Ganga Silk Guild",
                "email": "ganga.guild@example.com",
                "password": "guild-password",
                "district": "Varanasi",
                "craft": "Banarasi Saree",
                "personal_story": "Synthetic demo weaving collective.",
                "credential_summary": "Synthetic demo artisan guild ID",
            },
        )
        self.assertEqual(reg.status_code, 201)
        artisan_public_id = reg.json()["public_id"]
        self.assertNotIn("artisan_id", reg.json())
        self.assertEqual(reg.json()["verification_status"], "pending")

        admin_token = await self._login(
            settings.demo_admin_email,
            settings.demo_admin_password,
            "admin",
        )
        verify_seller = await self.client.patch(
            f"/admin/sellers/{artisan_public_id}/verify",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"status": "approved", "reason": "Synthetic demo credentials reviewed"},
        )
        self.assertEqual(verify_seller.status_code, 200)
        self.assertEqual(verify_seller.json()["verification_status"], "approved")

        seller_token = await self._login(
            "ganga.guild@example.com",
            "guild-password",
            "seller",
        )
        create_offer = await self.client.post(
            "/seller/offers",
            headers={"Authorization": f"Bearer {seller_token}"},
            json={
                "design_id": 10,
                "title": "Banarasi Saree",
                "material": "Tussar Silk",
                "price_inr": 2100,
                "stock": 3,
                "evidence_summary": "Sample loom evidence",
            },
        )
        self.assertEqual(create_offer.status_code, 201)
        offer_data = create_offer.json()
        self.assertEqual(offer_data["product_evidence_status"], "pending")

        catalog = await self.client.get("/designs/10/offers")
        self.assertEqual(catalog.status_code, 200)
        matching = [
            o for o in catalog.json()["offers"] if o["offer_id"] == offer_data["offer_id"]
        ]
        self.assertEqual(len(matching), 1)
        self.assertEqual(matching[0]["seller_status"], "approved")
        self.assertEqual(matching[0]["product_evidence_status"], "pending")

        verify_page = await self.client.get(offer_data["provenance_url"])
        self.assertEqual(verify_page.status_code, 200)
        self.assertEqual(verify_page.json()["seller_status"], "approved")
        self.assertEqual(verify_page.json()["product_evidence_status"], "pending")

    async def test_2_and_3_offer_order_provenance_consistency_and_isolation(self) -> None:
        buyer_token = await self._login(
            "asha.buyer.demo@example.com",
            SYNTHETIC_DEMO_PASSWORD,
            "consumer",
        )
        order_res = await self.client.post(
            "/orders",
            headers={"Authorization": f"Bearer {buyer_token}"},
            json={"items": [{"offer_id": 101, "quantity": 1}]},
        )
        self.assertEqual(order_res.status_code, 201)
        order = order_res.json()
        order_id = order["order_id"]
        self.assertEqual(order["total_inr"], 2000)
        self.assertEqual(order["items"][0]["offer_id"], 101)
        self.assertEqual(
            order["items"][0]["artisan_public_id"],
            "11111111-1111-4111-8111-111111111101",
        )
        self.assertNotIn("artisan_id", order["items"][0])
        self.assertEqual(order["items"][0]["unit_price_inr"], 2000)

        ravi_token = await self._login(
            "ravi.weavers.demo@example.com",
            SYNTHETIC_DEMO_PASSWORD,
            "seller",
        )
        ravi_orders = await self.client.get(
            "/seller/orders",
            headers={"Authorization": f"Bearer {ravi_token}"},
        )
        self.assertEqual(ravi_orders.status_code, 200)
        ravi_order_ids = [item["order_id"] for item in ravi_orders.json()["items"]]
        self.assertIn(order_id, ravi_order_ids)

        sharma_token = await self._login(
            "sharma.handloom.demo@example.com",
            SYNTHETIC_DEMO_PASSWORD,
            "seller",
        )
        sharma_orders = await self.client.get(
            "/seller/orders",
            headers={"Authorization": f"Bearer {sharma_token}"},
        )
        self.assertEqual(sharma_orders.status_code, 200)
        sharma_order_ids = [item["order_id"] for item in sharma_orders.json()["items"]]
        self.assertNotIn(order_id, sharma_order_ids)

        prov = await self.client.get("/verify/demo-101")
        self.assertEqual(prov.status_code, 200)
        prov_json = prov.json()
        self.assertEqual(prov_json["offer_id"], 101)
        self.assertEqual(prov_json["artisan_name"], "Ravi Weavers")
        self.assertEqual(prov_json["seller_status"], "approved")
        self.assertEqual(prov_json["product_evidence_status"], "pending")
        self.assertTrue(prov_json["is_demo"])
        self.assertIn("does not certify authenticity", prov_json["disclaimer"].lower())

        qr_res = await self.client.get("/verify/demo-101/qr")
        self.assertEqual(qr_res.status_code, 200)
        self.assertEqual(qr_res.headers["content-type"], "image/png")
        self.assertTrue(qr_res.content.startswith(b"\x89PNG\r\n\x1a\n"))

        # Scenario 3: Cross-buyer isolation
        unauth = await self.client.get(f"/orders/{order_id}")
        self.assertEqual(unauth.status_code, 401)

        await self.client.post(
            "/auth/register/consumer",
            json={
                "name": "Other Buyer",
                "email": "other.e2e@example.com",
                "password": "other-password",
            },
        )
        other_token = await self._login(
            "other.e2e@example.com",
            "other-password",
            "consumer",
        )
        cross_user = await self.client.get(
            f"/orders/{order_id}",
            headers={"Authorization": f"Bearer {other_token}"},
        )
        self.assertEqual(cross_user.status_code, 403)

    async def test_4_no_gi_certification_for_pending_offer(self) -> None:
        prov = await self.client.get("/verify/demo-101")
        self.assertEqual(prov.status_code, 200)
        self.assertEqual(prov.json()["product_evidence_status"], "pending")

        guide_res = await self.client.post(
            "/guide/ask",
            json={
                "question": "Is offer 101 certified authentic because Banarasi sarees have GI registration?",
                "offer_ids": [101],
            },
        )
        self.assertEqual(guide_res.status_code, 200)
        body = guide_res.json()
        self.assertTrue(body["used_fallback"])
        self.assertEqual(body["matched_offers"][0]["product_evidence_status"], "pending")
        self.assertIn("cannot", body["answer"].lower())
        self.assertIn("does not authenticate", body["disclaimer"].lower())

    async def test_5_sql_price_filter_under_2200(self) -> None:
        catalog = await self.client.get(
            "/designs/10/offers",
            params={"max_price_inr": 2200},
        )
        self.assertEqual(catalog.status_code, 200)
        catalog_ids = [o["offer_id"] for o in catalog.json()["offers"]]
        self.assertEqual(catalog_ids, [101])

        guide = await self.client.post(
            "/guide/ask",
            json={
                "question": "List Banarasi saree offers under ₹2200",
                "design_id": 10,
                "max_price_inr": 2200,
            },
        )
        self.assertEqual(guide.status_code, 200)
        guide_ids = [o["offer_id"] for o in guide.json()["matched_offers"]]
        self.assertEqual(guide_ids, [101])

    async def test_6_openapi_scalar_docs_and_test_routes_health(self) -> None:
        schema = fastapi_app.openapi()
        paths = schema["paths"]
        expected_paths = {
            "/heritagesetu/new",
            "/heritagesetu/sahil",
            "/auth/register/consumer",
            "/auth/register/seller",
            "/auth/login",
            "/designs",
            "/designs/{design_id}",
            "/designs/{design_id}/offers",
            "/offers/{offer_id}",
            "/artisans/{artisan_public_id}",
            "/orders",
            "/orders/me",
            "/orders/{order_id}",
            "/guide/ask",
            "/seller/me",
            "/seller/offers",
            "/seller/offers/{offer_id}",
            "/seller/orders",
            "/admin/sellers/pending",
            "/admin/sellers/{seller_public_id}",
            "/admin/sellers/{seller_public_id}/verify",
            "/admin/offers/{offer_id}/verify",
            "/verify/{public_id}",
            "/verify/{public_id}/qr",
        }
        self.assertTrue(expected_paths.issubset(set(paths.keys())))

        scalar = await self.client.get("/scalar")
        self.assertEqual(scalar.status_code, 200)

        r_new = await self.client.get("/heritagesetu/new")
        self.assertEqual(r_new.status_code, 200)
        self.assertEqual(r_new.json(), {"hello": "bro"})

        r_sahil = await self.client.get("/heritagesetu/sahil")
        self.assertEqual(r_sahil.status_code, 200)
        self.assertEqual(r_sahil.json(), {"hi": "not"})


if __name__ == "__main__":
    unittest.main()
