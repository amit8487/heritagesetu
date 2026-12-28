import os
import tempfile
import unittest

from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

import app.database as db_module
from app.main import app as fastapi_app
from app.models import ProductOffer
from app.seed import SYNTHETIC_DEMO_PASSWORD, seed_demo_data


class Phase3ConsumerOrdersTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_path = os.path.join(self.temp_dir.name, "phase3_test.db")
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

    async def _login_consumer(self, email: str, password: str) -> str:
        res = await self.client.post(
            "/auth/login",
            json={"email": email, "password": password, "role": "consumer"},
        )
        self.assertEqual(res.status_code, 200)
        return res.json()["access_token"]

    async def test_public_catalog_design_offers_and_price_filter(self) -> None:
        designs = await self.client.get("/designs", params={"district": "Varanasi"})
        self.assertEqual(designs.status_code, 200)
        self.assertEqual(len(designs.json()), 1)
        self.assertEqual(designs.json()[0]["design_id"], 10)

        detail = await self.client.get("/designs/10")
        self.assertEqual(detail.status_code, 200)
        self.assertIn("cultural_story", detail.json())
        self.assertEqual(len(detail.json()["source_references"]), 1)

        offers_res = await self.client.get("/designs/10/offers")
        self.assertEqual(offers_res.status_code, 200)
        body = offers_res.json()
        self.assertEqual(body["design_id"], 10)
        self.assertEqual(body["craft_name"], "Banarasi Saree")
        self.assertEqual(
            body["offers"],
            [
                {
                    "offer_id": 101,
                    "artisan_name": "Ravi Weavers",
                    "price_inr": 2000,
                    "seller_status": "approved",
                    "product_evidence_status": "pending",
                    "provenance_url": "/verify/demo-101",
                },
                {
                    "offer_id": 102,
                    "artisan_name": "Sharma Handloom",
                    "price_inr": 2400,
                    "seller_status": "approved",
                    "product_evidence_status": "reviewed",
                    "provenance_url": "/verify/demo-102",
                },
            ],
        )

        filtered = await self.client.get(
            "/designs/10/offers",
            params={"max_price_inr": 2199},
        )
        self.assertEqual(filtered.status_code, 200)
        filtered_ids = [o["offer_id"] for o in filtered.json()["offers"]]
        self.assertEqual(filtered_ids, [101])

        offer_101 = await self.client.get("/offers/101")
        self.assertEqual(offer_101.status_code, 200)
        self.assertEqual(offer_101.json()["artisan_name"], "Ravi Weavers")
        self.assertEqual(offer_101.json()["product_evidence_status"], "pending")

        # Pending seller's offer must not be publicly exposed
        offer_103 = await self.client.get("/offers/103")
        self.assertEqual(offer_103.status_code, 404)

        artisan_1 = await self.client.get("/artisans/11111111-1111-4111-8111-111111111101")
        self.assertEqual(artisan_1.status_code, 200)
        self.assertEqual(artisan_1.json()["name"], "Ravi Weavers")
        self.assertEqual(
            artisan_1.json()["public_id"],
            "11111111-1111-4111-8111-111111111101",
        )
        self.assertNotIn("artisan_id", artisan_1.json())
        self.assertNotIn("email", artisan_1.json())
        self.assertNotIn("password_hash", artisan_1.json())

    async def test_transactional_order_creation_stock_and_ownership(self) -> None:
        token = await self._login_consumer(
            "asha.buyer.demo@example.com",
            SYNTHETIC_DEMO_PASSWORD,
        )
        headers = {"Authorization": f"Bearer {token}"}

        order_res = await self.client.post(
            "/orders",
            headers=headers,
            json={"items": [{"offer_id": 101, "quantity": 2}]},
        )
        self.assertEqual(order_res.status_code, 201)
        order = order_res.json()
        self.assertEqual(order["status"], "placed")
        self.assertEqual(order["total_inr"], 4000)
        self.assertEqual(len(order["items"]), 1)
        self.assertEqual(order["items"][0]["offer_id"], 101)
        self.assertEqual(
            order["items"][0]["artisan_public_id"],
            "11111111-1111-4111-8111-111111111101",
        )
        self.assertNotIn("artisan_id", order["items"][0])
        self.assertEqual(order["items"][0]["quantity"], 2)
        self.assertEqual(order["items"][0]["unit_price_inr"], 2000)

        async with self.test_session_factory() as session:
            refreshed = await session.get(ProductOffer, 101)
            self.assertEqual(refreshed.stock, 3)

        my_orders = await self.client.get("/orders/me", headers=headers)
        self.assertEqual(my_orders.status_code, 200)
        self.assertEqual(len(my_orders.json()), 1)
        self.assertEqual(my_orders.json()[0]["order_id"], order["order_id"])

        own_order = await self.client.get(f"/orders/{order['order_id']}", headers=headers)
        self.assertEqual(own_order.status_code, 200)

        # Register second consumer and confirm cross-user access is blocked (403)
        await self.client.post(
            "/auth/register/consumer",
            json={
                "name": "Second Buyer",
                "email": "second.buyer@example.com",
                "password": "second-password",
            },
        )
        other_token = await self._login_consumer(
            "second.buyer@example.com",
            "second-password",
        )
        other_access = await self.client.get(
            f"/orders/{order['order_id']}",
            headers={"Authorization": f"Bearer {other_token}"},
        )
        self.assertEqual(other_access.status_code, 403)

    async def test_order_validation_and_conflict_rollback(self) -> None:
        token = await self._login_consumer(
            "asha.buyer.demo@example.com",
            SYNTHETIC_DEMO_PASSWORD,
        )
        headers = {"Authorization": f"Bearer {token}"}

        # Unauthenticated -> 401
        self.assertEqual(
            (await self.client.post("/orders", json={"items": [{"offer_id": 101, "quantity": 1}]})).status_code,
            401,
        )

        # Seller role -> 403
        seller_login = await self.client.post(
            "/auth/login",
            json={
                "email": "ravi.weavers.demo@example.com",
                "password": SYNTHETIC_DEMO_PASSWORD,
                "role": "seller",
            },
        )
        seller_token = seller_login.json()["access_token"]
        self.assertEqual(
            (
                await self.client.post(
                    "/orders",
                    headers={"Authorization": f"Bearer {seller_token}"},
                    json={"items": [{"offer_id": 101, "quantity": 1}]},
                )
            ).status_code,
            403,
        )

        # Invalid quantity -> 422
        self.assertEqual(
            (
                await self.client.post(
                    "/orders",
                    headers=headers,
                    json={"items": [{"offer_id": 101, "quantity": 0}]},
                )
            ).status_code,
            422,
        )

        # Missing offer -> 404
        self.assertEqual(
            (
                await self.client.post(
                    "/orders",
                    headers=headers,
                    json={"items": [{"offer_id": 9999, "quantity": 1}]},
                )
            ).status_code,
            404,
        )

        # Pending seller offer -> 404
        self.assertEqual(
            (
                await self.client.post(
                    "/orders",
                    headers=headers,
                    json={"items": [{"offer_id": 103, "quantity": 1}]},
                )
            ).status_code,
            404,
        )

        # Multi-item order where second item exceeds stock -> 409 & first item stock rolled back
        conflict = await self.client.post(
            "/orders",
            headers=headers,
            json={
                "items": [
                    {"offer_id": 101, "quantity": 1},
                    {"offer_id": 102, "quantity": 99},
                ]
            },
        )
        self.assertEqual(conflict.status_code, 409)

        async with self.test_session_factory() as session:
            offer_101 = await session.get(ProductOffer, 101)
            self.assertEqual(offer_101.stock, 5)


if __name__ == "__main__":
    unittest.main()
