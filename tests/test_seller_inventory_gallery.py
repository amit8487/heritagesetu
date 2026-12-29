from pathlib import Path
import sqlite3
import tempfile
import unittest

from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.config import Settings
import app.database as db_module
from app.main import create_app
from app.models import ProductOffer
from app.seed import SYNTHETIC_DEMO_PASSWORD, seed_demo_data

_VALID_PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n"
    b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    b"\x00\x00\x00\x0cIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q"
    b"\x00\x00\x00\x00IEND\xaeB`\x82"
)
_VALID_JPEG_BYTES = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"
_VALID_WEBP_BYTES = b"RIFF\x18\x00\x00\x00WEBPVP8 \x0c\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00"


class SellerInventoryAndGalleryTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_path = Path(self.temp_dir.name) / "inventory_gallery_test.db"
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

        async with self.test_session_factory() as session:
            await seed_demo_data(session)
            await session.commit()

        self.app = create_app(
            Settings(
                app_env="development",
                upload_dir=str(self.upload_dir),
                _env_file=None,
            )
        )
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

    async def _login(self, email: str, role: str) -> str:
        res = await self.client.post(
            "/auth/login",
            json={"email": email, "password": SYNTHETIC_DEMO_PASSWORD, "role": role},
        )
        self.assertEqual(res.status_code, 200)
        return res.json()["access_token"]

    async def test_delist_relist_visibility_orders_and_provenance_preservation(
        self,
    ) -> None:
        seller_token = await self._login("ravi.weavers.demo@example.com", "seller")
        consumer_token = await self._login("asha.buyer.demo@example.com", "consumer")
        seller_headers = {"Authorization": f"Bearer {seller_token}"}
        consumer_headers = {"Authorization": f"Bearer {consumer_token}"}

        # Consumer places an order while offer 101 is listed (stock 5 -> 4)
        order_before = await self.client.post(
            "/orders",
            headers=consumer_headers,
            json={"items": [{"offer_id": 101, "quantity": 1}]},
        )
        self.assertEqual(order_before.status_code, 201)
        order_id = order_before.json()["order_id"]

        # Delist offer 101 -> preserves stock (4), provenance, and order history
        delist_res = await self.client.patch(
            "/seller/offers/101",
            headers=seller_headers,
            json={"is_listed": False},
        )
        self.assertEqual(delist_res.status_code, 200)
        self.assertIs(delist_res.json()["is_listed"], False)
        self.assertEqual(delist_res.json()["stock"], 4)
        self.assertEqual(delist_res.json()["public_provenance_id"], "demo-101")
        self.assertEqual(delist_res.json()["product_evidence_status"], "pending")

        # Seller still sees offer 101 when viewing all or delisted filter
        all_offers = await self.client.get("/seller/offers", headers=seller_headers)
        self.assertEqual(all_offers.status_code, 200)
        self.assertTrue(any(o["offer_id"] == 101 for o in all_offers.json()["items"]))

        delisted_only = await self.client.get(
            "/seller/offers",
            headers=seller_headers,
            params={"is_listed": "false"},
        )
        self.assertEqual([o["offer_id"] for o in delisted_only.json()["items"]], [101])

        listed_only = await self.client.get(
            "/seller/offers",
            headers=seller_headers,
            params={"is_listed": "true"},
        )
        self.assertFalse(any(o["offer_id"] == 101 for o in listed_only.json()["items"]))

        # Hidden on public catalog & detail
        design_offers = await self.client.get("/designs/10/offers")
        self.assertEqual(design_offers.status_code, 200)
        self.assertFalse(any(o["offer_id"] == 101 for o in design_offers.json()["offers"]))
        self.assertEqual((await self.client.get("/offers/101")).status_code, 404)

        # Direct POST /orders against delisted offer MUST fail without decrementing stock
        blocked_order = await self.client.post(
            "/orders",
            headers=consumer_headers,
            json={"items": [{"offer_id": 101, "quantity": 1}]},
        )
        self.assertEqual(blocked_order.status_code, 404)
        async with self.test_session_factory() as session:
            offer_after = await session.get(ProductOffer, 101)
            self.assertEqual(offer_after.stock, 4)

        # Direct POST /orders against pending seller offer (103) also fails cleanly
        pending_order = await self.client.post(
            "/orders",
            headers=consumer_headers,
            json={"items": [{"offer_id": 103, "quantity": 1}]},
        )
        self.assertEqual(pending_order.status_code, 404)

        # Prior consumer/seller orders and provenance remain accessible
        self.assertEqual(
            (await self.client.get(f"/orders/{order_id}", headers=consumer_headers)).status_code,
            200,
        )
        prov_res = await self.client.get("/verify/demo-101")
        self.assertEqual(prov_res.status_code, 200)
        self.assertIs(prov_res.json()["is_listed"], False)
        self.assertIs(prov_res.json()["is_purchasable"], False)
        self.assertEqual(prov_res.json()["availability_status"], "unavailable_delisted")

        # Relisting blocked for pending seller (103)
        pending_token = await self._login("kashi.pending.demo@example.com", "seller")
        pending_relist = await self.client.patch(
            "/seller/offers/103",
            headers={"Authorization": f"Bearer {pending_token}"},
            json={"is_listed": True},
        )
        self.assertEqual(pending_relist.status_code, 403)

        # Approved seller relists 101 -> public again
        relist_res = await self.client.patch(
            "/seller/offers/101",
            headers=seller_headers,
            json={"is_listed": True},
        )
        self.assertEqual(relist_res.status_code, 200)
        self.assertIs(relist_res.json()["is_listed"], True)
        self.assertEqual((await self.client.get("/offers/101")).status_code, 200)

    async def test_multi_photo_gallery_lifecycle_limits_and_ownership(self) -> None:
        seller_a_token = await self._login("ravi.weavers.demo@example.com", "seller")
        seller_b_token = await self._login("sharma.handloom.demo@example.com", "seller")
        headers_a = {"Authorization": f"Bearer {seller_a_token}"}
        headers_b = {"Authorization": f"Bearer {seller_b_token}"}

        # Upload 2 photos initially
        up1 = await self.client.post(
            "/seller/offers/101/images",
            headers=headers_a,
            files={"file": ("one.png", _VALID_PNG_BYTES, "image/png")},
        )
        self.assertEqual(up1.status_code, 201)
        self.assertEqual(len(up1.json()["images"]), 1)
        img1 = up1.json()["images"][0]
        self.assertIs(img1["is_cover"], True)
        self.assertEqual(up1.json()["image_url"], img1["image_url"])

        up2 = await self.client.post(
            "/seller/offers/101/images",
            headers=headers_a,
            files={"file": ("two.jpg", _VALID_JPEG_BYTES, "image/jpeg")},
        )
        self.assertEqual(up2.status_code, 201)
        self.assertEqual(len(up2.json()["images"]), 2)
        img2 = up2.json()["images"][1]
        self.assertIs(img2["is_cover"], False)

        # Add 3rd and 4th later
        up3 = await self.client.post(
            "/seller/offers/101/images",
            headers=headers_a,
            files={"file": ("three.webp", _VALID_WEBP_BYTES, "image/webp")},
        )
        self.assertEqual(up3.status_code, 201)
        up4 = await self.client.post(
            "/seller/offers/101/images",
            headers=headers_a,
            files={"file": ("four.png", _VALID_PNG_BYTES, "image/png")},
        )
        self.assertEqual(up4.status_code, 201)
        images = up4.json()["images"]
        self.assertEqual(len(images), 4)

        # Reorder and set 3rd photo as cover -> syncs ProductOffer.image_url & consumer OfferDetail
        ordered_ids = [images[2]["image_id"], images[0]["image_id"], images[1]["image_id"], images[3]["image_id"]]
        reorder_res = await self.client.patch(
            "/seller/offers/101/images/order",
            headers=headers_a,
            json={"image_ids": ordered_ids, "cover_image_id": images[2]["image_id"]},
        )
        self.assertEqual(reorder_res.status_code, 200)
        self.assertEqual([i["image_id"] for i in reorder_res.json()["images"]], ordered_ids)
        self.assertEqual(reorder_res.json()["image_url"], images[2]["image_url"])

        # Dedicated cover switch endpoint works & preserves order
        cover_res = await self.client.patch(
            f"/seller/offers/101/images/{images[0]['image_id']}/cover",
            headers=headers_a,
        )
        self.assertEqual(cover_res.status_code, 200)
        self.assertEqual(cover_res.json()["image_url"], images[0]["image_url"])

        # Switch back to images[2] as cover before continuing assertions
        cover_back = await self.client.patch(
            f"/seller/offers/101/images/{images[2]['image_id']}/cover",
            headers=headers_a,
        )
        self.assertEqual(cover_back.status_code, 200)

        # Single-offer GET endpoint ownership & 404 checks
        self.assertEqual(
            (await self.client.get("/seller/offers/101", headers=headers_a)).status_code,
            200,
        )
        self.assertEqual(
            (await self.client.get("/seller/offers/99999", headers=headers_a)).status_code,
            404,
        )
        self.assertEqual(
            (await self.client.get("/seller/offers/101", headers=headers_b)).status_code,
            403,
        )

        # Price/stock edit on Seller B's already-reviewed offer 102 keeps reviewed status; material resets
        reviewed_keep = await self.client.patch(
            "/seller/offers/102",
            headers=headers_b,
            json={"price_inr": 2550, "stock": 3},
        )
        self.assertEqual(reviewed_keep.status_code, 200)
        self.assertEqual(reviewed_keep.json()["product_evidence_status"], "reviewed")
        self.assertIsNotNone(reviewed_keep.json()["reviewed_at"])

        reviewed_reset = await self.client.patch(
            "/seller/offers/102",
            headers=headers_b,
            json={"material": "Updated Silk Blend"},
        )
        self.assertEqual(reviewed_reset.status_code, 200)
        self.assertEqual(reviewed_reset.json()["product_evidence_status"], "pending")
        self.assertIsNone(reviewed_reset.json()["reviewed_at"])
        self.assertIsNone(reviewed_reset.json()["review_reason"])

        # Unrelated price/stock edit preserves all 4 photos
        patch_res = await self.client.patch(
            "/seller/offers/101",
            headers=headers_a,
            json={"price_inr": 2500, "stock": 0},
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(len(patch_res.json()["images"]), 4)

        # Public OfferDetail exposes cover image_url and gallery images
        pub_detail = await self.client.get("/offers/101")
        self.assertEqual(pub_detail.status_code, 200)
        self.assertEqual(pub_detail.json()["image_url"], images[2]["image_url"])
        self.assertEqual(len(pub_detail.json()["images"]), 4)

        # Delete active cover -> next photo promotes & file removed from disk
        deleted_filename = images[2]["image_url"].rsplit("/", 1)[-1]
        self.assertTrue((self.upload_dir / "offers" / "101" / deleted_filename).exists())
        del_res = await self.client.delete(
            f"/seller/offers/101/images/{images[2]['image_id']}",
            headers=headers_a,
        )
        self.assertEqual(del_res.status_code, 200)
        self.assertEqual(len(del_res.json()["images"]), 3)
        self.assertEqual(del_res.json()["image_url"], images[0]["image_url"])
        self.assertFalse((self.upload_dir / "offers" / "101" / deleted_filename).exists())

        # Cross-seller ownership enforced
        self.assertEqual(
            (
                await self.client.post(
                    "/seller/offers/101/images",
                    headers=headers_b,
                    files={"file": ("hack.png", _VALID_PNG_BYTES, "image/png")},
                )
            ).status_code,
            403,
        )
        self.assertEqual(
            (
                await self.client.patch(
                    "/seller/offers/101",
                    headers=headers_b,
                    json={"is_listed": False},
                )
            ).status_code,
            403,
        )

        # Invalid magic bytes, > 5 MB, and > 6 photo cap rejected
        self.assertEqual(
            (
                await self.client.post(
                    "/seller/offers/101/images",
                    headers=headers_a,
                    files={"file": ("fake.png", b"not an image", "image/png")},
                )
            ).status_code,
            415,
        )
        oversized = _VALID_JPEG_BYTES + (b"0" * (5 * 1024 * 1024))
        self.assertEqual(
            (
                await self.client.post(
                    "/seller/offers/101/images",
                    headers=headers_a,
                    files={"file": ("huge.jpg", oversized, "image/jpeg")},
                )
            ).status_code,
            413,
        )

        # Fill remaining 3 slots to hit 6 total, then verify 7th fails
        for idx in range(3):
            ok = await self.client.post(
                "/seller/offers/101/images",
                headers=headers_a,
                files={"file": (f"extra-{idx}.png", _VALID_PNG_BYTES, "image/png")},
            )
            self.assertEqual(ok.status_code, 201)
        seventh = await self.client.post(
            "/seller/offers/101/images",
            headers=headers_a,
            files={"file": ("seventh.png", _VALID_PNG_BYTES, "image/png")},
        )
        self.assertEqual(seventh.status_code, 422)

    async def test_idempotent_sqlite_migration_for_is_listed_and_gallery_table(
        self,
    ) -> None:
        legacy_db = Path(self.temp_dir.name) / "legacy_offers.db"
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
                """
                CREATE TABLE product_offers (
                    offer_id INTEGER PRIMARY KEY,
                    artisan_id INTEGER NOT NULL,
                    design_id INTEGER NOT NULL,
                    title VARCHAR(200) NOT NULL,
                    material VARCHAR(120) NOT NULL,
                    price_inr INTEGER NOT NULL,
                    stock INTEGER NOT NULL,
                    image_url VARCHAR(500),
                    evidence_summary TEXT NOT NULL,
                    product_evidence_status VARCHAR(20) NOT NULL,
                    public_provenance_id VARCHAR(100) NOT NULL
                )
                """
            )
            conn.execute(
                "INSERT INTO artisans VALUES (1, '11111111-1111-4111-8111-111111111101', 'Ravi', 'r@e.com', 'h', 'Varanasi', 'Banarasi Saree', 'approved')"
            )
            conn.execute(
                "INSERT INTO craft_designs VALUES (10, 'Banarasi Saree', 'Varanasi', 'desc', 'story', '[]')"
            )
            conn.execute(
                "INSERT INTO product_offers VALUES (101, 1, 10, 'Legacy Offer', 'Silk', 2000, 3, NULL, 'reviewed', 'reviewed', 'demo-101')"
            )
            conn.commit()
        finally:
            conn.close()

        legacy_engine = create_async_engine(f"sqlite+aiosqlite:///{legacy_db}", echo=False)
        try:
            async with legacy_engine.begin() as async_conn:
                await async_conn.run_sync(SQLModel.metadata.create_all)
                first = await async_conn.run_sync(
                    db_module.ensure_product_offer_extensions_sync
                )
                second = await async_conn.run_sync(
                    db_module.ensure_product_offer_extensions_sync
                )
            self.assertTrue(first)
            self.assertFalse(second)
        finally:
            await legacy_engine.dispose()

        verify_conn = sqlite3.connect(str(legacy_db))
        try:
            row = verify_conn.execute(
                "SELECT offer_id, is_listed, stock FROM product_offers WHERE offer_id = 101"
            ).fetchone()
            self.assertEqual(row, (101, 1, 3))
            tbl = verify_conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='product_offer_images'"
            ).fetchone()
            self.assertIsNotNone(tbl)
        finally:
            verify_conn.close()
