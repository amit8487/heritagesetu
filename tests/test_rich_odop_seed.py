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
from app.models import Artisan, CraftDesign, ProductOffer
from app.seed import seed_rich_odop_demo


class RichOdopSeedTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_path = os.path.join(self.temp_dir.name, "rich_odop_seed.db")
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
            await seed_rich_odop_demo(session)
            # Re-run to verify strict idempotency
            await seed_rich_odop_demo(session)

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

    async def test_rich_odop_hierarchy_and_comparable_offers(self) -> None:
        async with self.test_session_factory() as session:
            design_count = (await session.exec(select(func.count(CraftDesign.design_id)))).one()
            artisan_count = (await session.exec(select(func.count(Artisan.artisan_id)))).one()
            offer_count = (await session.exec(select(func.count(ProductOffer.offer_id)))).one()

        self.assertEqual(design_count, 17)
        self.assertEqual(artisan_count, 10)
        self.assertEqual(offer_count, 32)

        all_designs = await self.client.get("/designs")
        self.assertEqual(all_designs.status_code, 200)
        districts = {item["district"] for item in all_designs.json()}
        self.assertEqual(
            districts,
            {
                "Varanasi",
                "Lucknow",
                "Moradabad",
                "Khurja",
                "Bhadohi",
                "Saharanpur",
            },
        )

        banarasi = await self.client.get("/designs", params={"craft": "Banarasi Saree"})
        self.assertEqual(banarasi.status_code, 200)
        self.assertEqual(len(banarasi.json()), 5)

        chikan = await self.client.get("/designs", params={"craft": "Lucknow Chikankari"})
        self.assertEqual(chikan.status_code, 200)
        self.assertEqual(len(chikan.json()), 3)

        offers_res = await self.client.get("/designs/11/offers")
        self.assertEqual(offers_res.status_code, 200)
        offers = offers_res.json()["offers"]
        self.assertEqual(len(offers), 2)
        self.assertEqual(
            {o["product_evidence_status"] for o in offers},
            {"pending", "reviewed"},
        )
