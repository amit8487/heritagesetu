import os
from pathlib import Path
import sqlite3
import tempfile
import unittest
import uuid

from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel, select
from sqlmodel.ext.asyncio.session import AsyncSession

import app.database as db_module
from app.core.config import settings
from app.main import app as fastapi_app
from app.migrations.migrate_public_ids import migrate_database_file
from app.models import Artisan, Consumer
from app.seed import SYNTHETIC_DEMO_PASSWORD, seed_demo_data


class PublicUuidAndMigrationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_path = os.path.join(self.temp_dir.name, "uuid_test.db")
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

    async def test_multiple_registrations_generate_distinct_stable_uuid4s(self) -> None:
        consumer_ids = []
        for idx in range(3):
            res = await self.client.post(
                "/auth/register/consumer",
                json={
                    "name": f"Consumer {idx}",
                    "email": f"consumer{idx}@example.com",
                    "password": "test-password",
                },
            )
            self.assertEqual(res.status_code, 201)
            body = res.json()
            self.assertNotIn("consumer_id", body)
            self.assertEqual(uuid.UUID(body["public_id"]).version, 4)
            consumer_ids.append(body["public_id"])

        self.assertEqual(len(set(consumer_ids)), 3)

        # Reject client-supplied public_id or consumer_id
        forged = await self.client.post(
            "/auth/register/consumer",
            json={
                "name": "Forged",
                "email": "forged@example.com",
                "password": "test-password",
                "public_id": str(uuid.uuid4()),
            },
        )
        self.assertEqual(forged.status_code, 422)

        seller_ids = []
        for idx in range(2):
            res = await self.client.post(
                "/auth/register/seller",
                json={
                    "name": f"Artisan {idx}",
                    "email": f"artisan{idx}@example.com",
                    "password": "seller-password",
                    "district": "Varanasi",
                    "craft": "Banarasi Saree",
                },
            )
            self.assertEqual(res.status_code, 201)
            body = res.json()
            self.assertNotIn("artisan_id", body)
            self.assertEqual(uuid.UUID(body["public_id"]).version, 4)
            seller_ids.append(body["public_id"])

        self.assertEqual(len(set(seller_ids)), 2)

        # Confirm UUID stability across logins / seller profile fetches
        seller_token = await self._login("artisan0@example.com", "seller-password", "seller")
        me_res = await self.client.get(
            "/seller/me",
            headers={"Authorization": f"Bearer {seller_token}"},
        )
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.json()["public_id"], seller_ids[0])
        self.assertNotIn("artisan_id", me_res.json())

    def test_legacy_sqlite_migration_backfills_preserving_fks_and_ids(self) -> None:
        legacy_db = Path(self.temp_dir.name) / "legacy_copy.db"
        conn = sqlite3.connect(str(legacy_db))
        conn.executescript(
            """
            PRAGMA foreign_keys=ON;
            CREATE TABLE consumers (
                consumer_id INTEGER PRIMARY KEY,
                name VARCHAR(120) NOT NULL,
                email VARCHAR(255) NOT NULL UNIQUE,
                password_hash VARCHAR NOT NULL
            );
            CREATE TABLE artisans (
                artisan_id INTEGER PRIMARY KEY,
                name VARCHAR(120) NOT NULL,
                email VARCHAR(255) NOT NULL UNIQUE,
                password_hash VARCHAR NOT NULL,
                district VARCHAR(120) NOT NULL,
                craft VARCHAR(120) NOT NULL,
                personal_story VARCHAR NOT NULL DEFAULT '',
                credential_summary VARCHAR NOT NULL DEFAULT '',
                verification_status VARCHAR NOT NULL DEFAULT 'pending',
                reviewed_at DATETIME,
                reviewer_id VARCHAR(255),
                review_reason VARCHAR
            );
            CREATE TABLE craft_designs (
                design_id INTEGER PRIMARY KEY,
                craft_name VARCHAR(150) NOT NULL,
                district VARCHAR(120) NOT NULL,
                description VARCHAR NOT NULL,
                cultural_story VARCHAR NOT NULL,
                source_references JSON NOT NULL
            );
            CREATE TABLE product_offers (
                offer_id INTEGER PRIMARY KEY,
                artisan_id INTEGER NOT NULL REFERENCES artisans(artisan_id),
                design_id INTEGER NOT NULL REFERENCES craft_designs(design_id),
                title VARCHAR(200) NOT NULL,
                material VARCHAR(120) NOT NULL,
                price_inr INTEGER NOT NULL,
                stock INTEGER NOT NULL,
                image_url VARCHAR,
                evidence_summary VARCHAR NOT NULL,
                product_evidence_status VARCHAR NOT NULL,
                public_provenance_id VARCHAR(100) NOT NULL UNIQUE,
                reviewed_at DATETIME,
                reviewer_id VARCHAR(255),
                review_reason VARCHAR
            );
            CREATE TABLE orders (
                order_id INTEGER PRIMARY KEY,
                consumer_id INTEGER NOT NULL REFERENCES consumers(consumer_id),
                total_inr INTEGER NOT NULL,
                created_at DATETIME NOT NULL,
                status VARCHAR NOT NULL
            );
            INSERT INTO consumers (consumer_id, name, email, password_hash)
            VALUES (1, 'Legacy Buyer', 'legacy.buyer@example.com', 'hash1');
            INSERT INTO artisans (artisan_id, name, email, password_hash, district, craft, verification_status)
            VALUES (1, 'Legacy Weaver', 'legacy.weaver@example.com', 'hash2', 'Varanasi', 'Banarasi Saree', 'approved');
            INSERT INTO craft_designs (design_id, craft_name, district, description, cultural_story, source_references)
            VALUES (10, 'Banarasi Saree', 'Varanasi', 'Desc', 'Story', '[]');
            INSERT INTO product_offers (offer_id, artisan_id, design_id, title, material, price_inr, stock, evidence_summary, product_evidence_status, public_provenance_id)
            VALUES (101, 1, 10, 'Banarasi Saree', 'Silk', 2000, 3, 'Summary', 'pending', 'demo-101');
            INSERT INTO orders (order_id, consumer_id, total_inr, created_at, status)
            VALUES (50, 1, 2000, '2026-12-28T00:00:00Z', 'placed');
            """
        )
        conn.close()

        summary = migrate_database_file(legacy_db, create_backup=True)
        self.assertEqual(summary["integrity"], "ok")
        self.assertEqual(summary["backfilled"], {"consumers": 1, "artisans": 1})
        self.assertTrue(Path(summary["backup_path"]).exists())

        conn_after = sqlite3.connect(str(legacy_db))
        c_row = conn_after.execute(
            "SELECT consumer_id, public_id FROM consumers WHERE consumer_id=1"
        ).fetchone()
        a_row = conn_after.execute(
            "SELECT artisan_id, public_id FROM artisans WHERE artisan_id=1"
        ).fetchone()
        o_row = conn_after.execute(
            "SELECT order_id, consumer_id FROM orders WHERE order_id=50"
        ).fetchone()
        conn_after.close()

        self.assertEqual(c_row[0], 1)
        self.assertEqual(uuid.UUID(c_row[1]).version, 4)
        self.assertEqual(a_row[0], 1)
        self.assertEqual(uuid.UUID(a_row[1]).version, 4)
        self.assertEqual(o_row, (50, 1))

        # Running migration a second time preserves the exact existing UUIDs
        second_run = migrate_database_file(legacy_db, create_backup=False)
        self.assertEqual(second_run["backfilled"], {"consumers": 0, "artisans": 0})
        conn_second = sqlite3.connect(str(legacy_db))
        self.assertEqual(
            conn_second.execute("SELECT public_id FROM consumers WHERE consumer_id=1").fetchone()[0],
            c_row[1],
        )
        self.assertEqual(
            conn_second.execute("SELECT public_id FROM artisans WHERE artisan_id=1").fetchone()[0],
            a_row[1],
        )
        conn_second.close()

    async def test_uuid_routes_malformed_unknown_self_approve_and_cross_account(self) -> None:
        reg_seller = await self.client.post(
            "/auth/register/seller",
            json={
                "name": "UUID Loom",
                "email": "uuid.loom@example.com",
                "password": "loom-password",
                "district": "Varanasi",
                "craft": "Banarasi Saree",
            },
        )
        seller_uuid = reg_seller.json()["public_id"]

        seller_token = await self._login("uuid.loom@example.com", "loom-password", "seller")
        # Seller cannot self-approve via admin endpoint (403)
        self_approve = await self.client.patch(
            f"/admin/sellers/{seller_uuid}/verify",
            headers={"Authorization": f"Bearer {seller_token}"},
            json={"status": "approved", "reason": "Self-approval attempt"},
        )
        self.assertEqual(self_approve.status_code, 403)

        # Admin approves seller via UUID
        admin_token = await self._login(
            settings.demo_admin_email,
            settings.demo_admin_password,
            "admin",
        )
        approve = await self.client.patch(
            f"/admin/sellers/{seller_uuid}/verify",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"status": "approved", "reason": "Synthetic demo credentials reviewed"},
        )
        self.assertEqual(approve.status_code, 200)
        self.assertEqual(approve.json()["public_id"], seller_uuid)
        self.assertNotIn("artisan_id", approve.json())

        # Malformed & unknown UUIDs -> 422 / 404
        unknown_uuid = "99999999-9999-4999-8999-999999999999"
        self.assertEqual((await self.client.get("/artisans/1")).status_code, 422)
        self.assertEqual((await self.client.get("/artisans/not-a-uuid")).status_code, 422)
        self.assertEqual((await self.client.get(f"/artisans/{unknown_uuid}")).status_code, 404)
        self.assertEqual(
            (
                await self.client.get(
                    "/admin/sellers/1",
                    headers={"Authorization": f"Bearer {admin_token}"},
                )
            ).status_code,
            422,
        )
        self.assertEqual(
            (
                await self.client.get(
                    f"/admin/sellers/{unknown_uuid}",
                    headers={"Authorization": f"Bearer {admin_token}"},
                )
            ).status_code,
            404,
        )

        # Public artisan lookup via UUID exposes public_id only (no numeric ID, no email)
        public_profile = await self.client.get(f"/artisans/{seller_uuid}")
        self.assertEqual(public_profile.status_code, 200)
        self.assertEqual(public_profile.json()["public_id"], seller_uuid)
        self.assertNotIn("artisan_id", public_profile.json())
        self.assertNotIn("email", public_profile.json())

        # Cross-account isolation + QR + RAG still work end-to-end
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
        order_id = order_res.json()["order_id"]

        await self.client.post(
            "/auth/register/consumer",
            json={
                "name": "Other Buyer",
                "email": "other.uuid@example.com",
                "password": "other-password",
            },
        )
        other_token = await self._login("other.uuid@example.com", "other-password", "consumer")
        self.assertEqual(
            (
                await self.client.get(
                    f"/orders/{order_id}",
                    headers={"Authorization": f"Bearer {other_token}"},
                )
            ).status_code,
            403,
        )

        # Provenance & RAG check
        self.assertEqual((await self.client.get("/verify/demo-101")).status_code, 200)
        guide = await self.client.post(
            "/guide/ask",
            headers={"Authorization": f"Bearer {buyer_token}"},
            json={"question": "Is offer 101 verified?", "offer_ids": [101]},
        )
        self.assertEqual(guide.status_code, 200)
        self.assertEqual(guide.json()["matched_offers"][0]["product_evidence_status"], "pending")


if __name__ == "__main__":
    unittest.main()
