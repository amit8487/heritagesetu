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
from app.seed import SYNTHETIC_DEMO_PASSWORD, seed_demo_data

_TEST_ADMIN_EMAIL = "avatar-test-admin@example.com"
_TEST_ADMIN_PASSWORD = "synthetic-avatar-admin-password"

_VALID_PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n"
    b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    b"\x00\x00\x00\x0cIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q"
    b"\x00\x00\x00\x00IEND\xaeB`\x82"
)
_VALID_JPEG_BYTES = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"
_VALID_WEBP_BYTES = b"RIFF\x18\x00\x00\x00WEBPVP8 \x0c\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00"


class SellerAvatarIntegrationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_path = Path(self.temp_dir.name) / "avatar_test.db"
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
        ambient_email = "ambient-avatar-admin@example.com"
        ambient_password = "synthetic-ambient-avatar-password"
        with patch.dict(
            "os.environ",
            {"DEMO_ADMIN_EMAIL": ambient_email, "DEMO_ADMIN_PASSWORD": ambient_password},
        ):
            isolated_settings = self._make_app_settings()

        self.assertEqual(isolated_settings.demo_admin_email, _TEST_ADMIN_EMAIL)
        self.assertEqual(isolated_settings.demo_admin_password, _TEST_ADMIN_PASSWORD)
        login = await self.client.post(
            "/auth/login",
            json={
                "email": isolated_settings.demo_admin_email,
                "password": isolated_settings.demo_admin_password,
                "role": "admin",
            },
        )
        self.assertEqual(login.status_code, 200)
        token = login.json()["access_token"]
        claims = decode_access_token(token)
        self.assertEqual(claims["sub"], _TEST_ADMIN_EMAIL)
        self.assertEqual(claims["role"], "admin")
        authorized = await self.client.get(
            "/admin/sellers/pending", headers={"Authorization": f"Bearer {token}"}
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
            "/admin/sellers/pending",
            headers={"Authorization": f"Bearer {foreign_token}"},
        )
        self.assertEqual(rejected_subject.status_code, 401)

    async def _login_seller(self, email: str = "ravi.weavers.demo@example.com") -> str:
        res = await self.client.post(
            "/auth/login",
            json={
                "email": email,
                "password": SYNTHETIC_DEMO_PASSWORD,
                "role": "seller",
            },
        )
        self.assertEqual(res.status_code, 200)
        return res.json()["access_token"]

    async def test_upload_replace_delete_and_persist_avatar_without_resetting_approval(
        self,
    ) -> None:
        token = await self._login_seller()
        headers = {"Authorization": f"Bearer {token}"}

        # 1. Upload PNG avatar
        upload_res = await self.client.put(
            "/seller/me/avatar",
            headers=headers,
            files={"file": ("../../evil.png", _VALID_PNG_BYTES, "image/png")},
        )
        self.assertEqual(upload_res.status_code, 200)
        data = upload_res.json()
        first_url = data["profile_image_url"]
        self.assertIsNotNone(first_url)
        self.assertTrue(first_url.startswith("/uploads/avatars/"))
        self.assertNotIn("evil", first_url)
        self.assertEqual(data["verification_status"], "approved")

        # Persists across GET /seller/me and public artisan profile
        me_res = await self.client.get("/seller/me", headers=headers)
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.json()["profile_image_url"], first_url)

        public_res = await self.client.get(f"/artisans/{data['public_id']}")
        self.assertEqual(public_res.status_code, 200)
        self.assertEqual(public_res.json()["profile_image_url"], first_url)

        # Served via StaticFiles
        img_res = await self.client.get(first_url)
        self.assertEqual(img_res.status_code, 200)
        self.assertEqual(img_res.content, _VALID_PNG_BYTES)

        first_filename = first_url.rsplit("/", 1)[-1]
        self.assertTrue((self.upload_dir / "avatars" / first_filename).exists())

        # 2. Replace with WebP avatar -> old file deleted cleanly
        replace_res = await self.client.put(
            "/seller/me/avatar",
            headers=headers,
            files={"file": ("workshop.webp", _VALID_WEBP_BYTES, "image/webp")},
        )
        self.assertEqual(replace_res.status_code, 200)
        second_url = replace_res.json()["profile_image_url"]
        self.assertNotEqual(second_url, first_url)
        self.assertEqual(replace_res.json()["verification_status"], "approved")
        self.assertFalse((self.upload_dir / "avatars" / first_filename).exists())

        second_filename = second_url.rsplit("/", 1)[-1]
        self.assertTrue((self.upload_dir / "avatars" / second_filename).exists())

        # 3. Delete avatar -> cleared and idempotent
        del_res = await self.client.delete("/seller/me/avatar", headers=headers)
        self.assertEqual(del_res.status_code, 200)
        self.assertIsNone(del_res.json()["profile_image_url"])
        self.assertEqual(del_res.json()["verification_status"], "approved")
        self.assertFalse((self.upload_dir / "avatars" / second_filename).exists())

        del_again = await self.client.delete("/seller/me/avatar", headers=headers)
        self.assertEqual(del_again.status_code, 200)
        self.assertIsNone(del_again.json()["profile_image_url"])

    async def test_seller_me_statuses_and_admin_approval_reflection(self) -> None:
        approved_token = await self._login_seller("ravi.weavers.demo@example.com")
        approved_me = await self.client.get(
            "/seller/me",
            headers={"Authorization": f"Bearer {approved_token}"},
        )
        self.assertEqual(approved_me.status_code, 200)
        self.assertEqual(approved_me.json()["verification_status"], "approved")
        self.assertIsNone(approved_me.json()["profile_image_url"])

        pending_token = await self._login_seller("kashi.pending.demo@example.com")
        pending_me = await self.client.get(
            "/seller/me",
            headers={"Authorization": f"Bearer {pending_token}"},
        )
        self.assertEqual(pending_me.status_code, 200)
        self.assertEqual(pending_me.json()["verification_status"], "pending")
        self.assertIsNone(pending_me.json()["profile_image_url"])
        kashi_uuid = pending_me.json()["public_id"]

        admin_login = await self.client.post(
            "/auth/login",
            json={
                "email": self.app_settings.demo_admin_email,
                "password": self.app_settings.demo_admin_password,
                "role": "admin",
            },
        )
        self.assertEqual(admin_login.status_code, 200)
        admin_token = admin_login.json()["access_token"]

        verify_res = await self.client.patch(
            f"/admin/sellers/{kashi_uuid}/verify",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"status": "approved", "reason": "Verified workshop documents."},
        )
        self.assertEqual(verify_res.status_code, 200)

        refreshed_me = await self.client.get(
            "/seller/me",
            headers={"Authorization": f"Bearer {pending_token}"},
        )
        self.assertEqual(refreshed_me.status_code, 200)
        self.assertEqual(refreshed_me.json()["verification_status"], "approved")

    async def test_rejects_invalid_magic_bytes_empty_oversized_and_unauthorized(
        self,
    ) -> None:
        # Unauthenticated
        unauth = await self.client.put(
            "/seller/me/avatar",
            files={"file": ("avatar.jpg", _VALID_JPEG_BYTES, "image/jpeg")},
        )
        self.assertEqual(unauth.status_code, 401)

        # Consumer token rejected
        consumer_token = create_access_token("1", "consumer")
        wrong_role = await self.client.put(
            "/seller/me/avatar",
            headers={"Authorization": f"Bearer {consumer_token}"},
            files={"file": ("avatar.jpg", _VALID_JPEG_BYTES, "image/jpeg")},
        )
        self.assertEqual(wrong_role.status_code, 403)

        seller_token = await self._login_seller()
        headers = {"Authorization": f"Bearer {seller_token}"}

        # Plain text disguised as PNG
        fake_png = await self.client.put(
            "/seller/me/avatar",
            headers=headers,
            files={"file": ("fake.png", b"not really a png file", "image/png")},
        )
        self.assertEqual(fake_png.status_code, 415)

        # Empty payload
        empty_res = await self.client.put(
            "/seller/me/avatar",
            headers=headers,
            files={"file": ("empty.png", b"", "image/png")},
        )
        self.assertEqual(empty_res.status_code, 422)

        # Oversized payload (> 2 MB)
        oversized = _VALID_JPEG_BYTES + (b"0" * (2 * 1024 * 1024))
        big_res = await self.client.put(
            "/seller/me/avatar",
            headers=headers,
            files={"file": ("big.jpg", oversized, "image/jpeg")},
        )
        self.assertEqual(big_res.status_code, 413)

    async def test_idempotent_sqlite_migration_adds_profile_image_url_safely(
        self,
    ) -> None:
        legacy_db = Path(self.temp_dir.name) / "legacy.db"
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
                "INSERT INTO artisans VALUES (1, '11111111-1111-4111-8111-111111111101', 'Legacy Loom', 'legacy@example.com', 'hash', 'Varanasi', 'Banarasi Saree', 'approved')"
            )
            conn.commit()
        finally:
            conn.close()

        legacy_engine = create_async_engine(f"sqlite+aiosqlite:///{legacy_db}", echo=False)
        try:
            async with legacy_engine.begin() as async_conn:
                first_changed = await async_conn.run_sync(
                    db_module.ensure_artisan_profile_image_column_sync
                )
                second_changed = await async_conn.run_sync(
                    db_module.ensure_artisan_profile_image_column_sync
                )
            self.assertTrue(first_changed)
            self.assertFalse(second_changed)
        finally:
            await legacy_engine.dispose()

        verify_conn = sqlite3.connect(str(legacy_db))
        try:
            row = verify_conn.execute(
                "SELECT artisan_id, name, verification_status, profile_image_url FROM artisans WHERE artisan_id = 1"
            ).fetchone()
            self.assertEqual(row, (1, "Legacy Loom", "approved", None))
        finally:
            verify_conn.close()
