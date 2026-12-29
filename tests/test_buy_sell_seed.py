import os
import tempfile
import unittest

from httpx import ASGITransport, AsyncClient
from sqlalchemy import event, func
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel, select
from sqlmodel.ext.asyncio.session import AsyncSession

import app.database as db_module
from app.main import app as fastapi_app
from app.models import (
    Artisan,
    Consumer,
    CraftDesign,
    Order,
    ProductEvidenceStatus,
    ProductOffer,
    SellerVerificationStatus,
)
from app.seed import SYNTHETIC_DEMO_PASSWORD, seed_buy_sell_demo


class BuySellDemoSeedTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_path = os.path.join(self.temp_dir.name, "buy_sell_seed.db")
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
            await seed_buy_sell_demo(session)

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

    async def _login(self, email: str, role: str) -> str:
        res = await self.client.post(
            "/auth/login",
            json={
                "email": email,
                "password": SYNTHETIC_DEMO_PASSWORD,
                "role": role,
            },
        )
        self.assertEqual(res.status_code, 200, res.text)
        return res.json()["access_token"]

    async def test_seed_idempotency_preserves_counts_orders_and_stock(self) -> None:
        async with self.test_session_factory() as session:
            designs_total = (await session.exec(select(func.count(CraftDesign.design_id)))).one()
            artisans_total = (await session.exec(select(func.count(Artisan.artisan_id)))).one()
            offers_total = (await session.exec(select(func.count(ProductOffer.offer_id)))).one()
            consumers_total = (await session.exec(select(func.count(Consumer.consumer_id)))).one()

        self.assertEqual(designs_total, 4)
        self.assertEqual(artisans_total, 3)
        self.assertEqual(offers_total, 7)
        self.assertEqual(consumers_total, 1)

        # Place an order to mutate stock on offer 101 (5 -> 3)
        consumer_token = await self._login("asha.buyer.demo@example.com", "consumer")
        order_res = await self.client.post(
            "/orders",
            headers={"Authorization": f"Bearer {consumer_token}"},
            json={"items": [{"offer_id": 101, "quantity": 2}]},
        )
        self.assertEqual(order_res.status_code, 201, order_res.text)
        created_order_id = order_res.json()["order_id"]

        # Re-running seed must NOT duplicate records, reset decremented stock, or delete orders
        async with self.test_session_factory() as session:
            summary = await seed_buy_sell_demo(session)

        self.assertEqual(
            summary,
            {"designs": 4, "artisans": 3, "offers": 7, "consumers": 1},
        )

        async with self.test_session_factory() as session:
            offer_101 = await session.get(ProductOffer, 101)
            persisted_order = await session.get(Order, created_order_id)
            orders_count = (await session.exec(select(func.count(Order.order_id)))).one()

        self.assertIsNotNone(offer_101)
        self.assertEqual(offer_101.stock, 3)
        self.assertIsNotNone(persisted_order)
        self.assertEqual(orders_count, 1)

    async def test_comparable_offers_out_of_stock_and_pending_seller_hiding(self) -> None:
        # Banarasi Saree: exposes only approved sellers' offers (101, 102); hides pending seller's offer 103
        banarasi_offers = await self.client.get("/designs/10/offers")
        self.assertEqual(banarasi_offers.status_code, 200)
        self.assertEqual(
            [o["offer_id"] for o in banarasi_offers.json()["offers"]],
            [101, 102],
        )
        self.assertEqual(
            (await self.client.get("/offers/103")).status_code,
            404,
        )

        # Bhadohi Carpet: two competing approved offers (201 reviewed, 202 pending & stock=0)
        bhadohi_offers = await self.client.get("/designs/31/offers")
        self.assertEqual(bhadohi_offers.status_code, 200)
        self.assertEqual(
            [o["offer_id"] for o in bhadohi_offers.json()["offers"]],
            [201, 202],
        )
        offer_202 = await self.client.get("/offers/202")
        self.assertEqual(offer_202.status_code, 200)
        self.assertEqual(offer_202.json()["stock"], 0)
        self.assertEqual(offer_202.json()["product_evidence_status"], "pending")

        # Purchasing out-of-stock offer 202 returns 409 Conflict
        consumer_token = await self._login("asha.buyer.demo@example.com", "consumer")
        out_of_stock_order = await self.client.post(
            "/orders",
            headers={"Authorization": f"Bearer {consumer_token}"},
            json={"items": [{"offer_id": 202, "quantity": 1}]},
        )
        self.assertEqual(out_of_stock_order.status_code, 409)

        # Seller isolation & pending seller gate
        ravi_token = await self._login("ravi.weavers.demo@example.com", "seller")
        sharma_token = await self._login("sharma.handloom.demo@example.com", "seller")
        pending_token = await self._login("kashi.pending.demo@example.com", "seller")

        ravi_offers = await self.client.get(
            "/seller/offers",
            headers={"Authorization": f"Bearer {ravi_token}"},
        )
        sharma_offers = await self.client.get(
            "/seller/offers",
            headers={"Authorization": f"Bearer {sharma_token}"},
        )
        self.assertEqual([i["offer_id"] for i in ravi_offers.json()["items"]], [101, 201, 203])
        self.assertEqual([i["offer_id"] for i in sharma_offers.json()["items"]], [102, 202, 204])

        # Pending seller cannot publish a new offer
        pending_publish = await self.client.post(
            "/seller/offers",
            headers={"Authorization": f"Bearer {pending_token}"},
            json={
                "design_id": 10,
                "title": "Pending Seller Attempt",
                "material": "Silk",
                "price_inr": 2500,
                "stock": 2,
                "evidence_summary": "Attempt before approval",
            },
        )
        self.assertEqual(pending_publish.status_code, 403)

        # Verify unique provenance IDs & valid seller/evidence statuses across all 7 offers
        async with self.test_session_factory() as session:
            all_offers = (await session.exec(select(ProductOffer))).all()
            provenance_ids = {o.public_provenance_id for o in all_offers}
            self.assertEqual(len(all_offers), 7)
            self.assertEqual(len(provenance_ids), 7)
            self.assertEqual(
                {o.product_evidence_status for o in all_offers},
                {ProductEvidenceStatus.PENDING, ProductEvidenceStatus.REVIEWED},
            )
            ravi = await session.get(Artisan, 1)
            pending_seller = await session.get(Artisan, 3)
            self.assertEqual(ravi.verification_status, SellerVerificationStatus.APPROVED)
            self.assertEqual(pending_seller.verification_status, SellerVerificationStatus.PENDING)
