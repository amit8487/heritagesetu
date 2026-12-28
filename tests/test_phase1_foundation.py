import os
import tempfile
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import event, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel, select
from sqlmodel.ext.asyncio.session import AsyncSession

import app.database as db_module
from app.main import app
from app.models import (
    Artisan,
    Consumer,
    CraftDesign,
    Order,
    OrderItem,
    ProductEvidenceStatus,
    ProductOffer,
    SellerVerificationStatus,
)
from app.seed import seed_demo_data


class Phase1FoundationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_path = os.path.join(self.temp_dir.name, "phase1_test.db")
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

        import app.main as main_module

        self.orig_main_close = main_module.close_db
        main_module.close_db = self.test_engine.dispose

    async def asyncTearDown(self) -> None:
        import app.main as main_module

        main_module.close_db = self.orig_main_close
        db_module.engine = self.orig_engine
        db_module.async_session_factory = self.orig_factory
        await self.test_engine.dispose()
        self.temp_dir.cleanup()

    def test_existing_routes_and_scalar_docs_return_200(self) -> None:
        with TestClient(app) as client:
            r_new = client.get("/heritagesetu/new")
            r_sahil = client.get("/heritagesetu/sahil")
            r_scalar = client.get("/scalar")

        self.assertEqual(r_new.status_code, 200)
        self.assertEqual(r_new.json(), {"hello": "bro"})
        self.assertEqual(r_sahil.status_code, 200)
        self.assertEqual(r_sahil.json(), {"hi": "not"})
        self.assertEqual(r_scalar.status_code, 200)

    async def test_foreign_key_enforcement_rejects_orphan_records(self) -> None:
        await db_module.init_db()

        async with self.test_session_factory() as session:
            orphan_offer = ProductOffer(
                artisan_id=9999,
                design_id=9999,
                title="Orphan Craft",
                material="Silk",
                price_inr=1500,
                stock=2,
                public_provenance_id="orphan-9999",
            )
            session.add(orphan_offer)
            with self.assertRaises(IntegrityError):
                await session.commit()
            await session.rollback()

    async def test_idempotent_seed_and_contract_demo_records(self) -> None:
        await db_module.init_db()

        async with self.test_session_factory() as session:
            await seed_demo_data(session)
        async with self.test_session_factory() as session:
            await seed_demo_data(session)

        async with self.test_session_factory() as session:
            design_count = (await session.exec(select(func.count(CraftDesign.design_id)))).one()
            artisan_count = (await session.exec(select(func.count(Artisan.artisan_id)))).one()
            offer_count = (await session.exec(select(func.count(ProductOffer.offer_id)))).one()
            consumer_count = (await session.exec(select(func.count(Consumer.consumer_id)))).one()

            self.assertEqual(design_count, 1)
            self.assertEqual(artisan_count, 3)
            self.assertEqual(offer_count, 3)
            self.assertEqual(consumer_count, 1)

            design_10 = await session.get(CraftDesign, 10)
            offer_101 = await session.get(ProductOffer, 101)
            offer_102 = await session.get(ProductOffer, 102)
            offer_103 = await session.get(ProductOffer, 103)
            ravi = await session.get(Artisan, 1)
            sharma = await session.get(Artisan, 2)
            pending_seller = await session.get(Artisan, 3)

            self.assertIsNotNone(design_10)
            self.assertEqual(design_10.craft_name, "Banarasi Saree")
            self.assertEqual(ravi.name, "Ravi Weavers")
            self.assertEqual(ravi.verification_status, SellerVerificationStatus.APPROVED)
            self.assertEqual(offer_101.price_inr, 2000)
            self.assertEqual(offer_101.product_evidence_status, ProductEvidenceStatus.PENDING)
            self.assertEqual(offer_101.public_provenance_id, "demo-101")

            self.assertEqual(sharma.name, "Sharma Handloom")
            self.assertEqual(sharma.verification_status, SellerVerificationStatus.APPROVED)
            self.assertEqual(offer_102.price_inr, 2400)
            self.assertEqual(offer_102.product_evidence_status, ProductEvidenceStatus.REVIEWED)
            self.assertEqual(offer_102.public_provenance_id, "demo-102")

            self.assertEqual(pending_seller.verification_status, SellerVerificationStatus.PENDING)
            self.assertEqual(offer_103.product_evidence_status, ProductEvidenceStatus.PENDING)

    def test_money_fields_are_integer_never_float(self) -> None:
        self.assertIs(ProductOffer.model_fields["price_inr"].annotation, int)
        self.assertIs(Order.model_fields["total_inr"].annotation, int)
        self.assertIs(OrderItem.model_fields["unit_price_inr"].annotation, int)


if __name__ == "__main__":
    unittest.main()
