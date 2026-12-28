import os
import tempfile
import unittest
import uuid
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

import app.database as db_module
from app.api.dependencies import (
    AdminIdentity,
    get_current_admin,
    get_current_artisan,
    get_current_consumer,
    require_admin,
)
from app.core.config import settings
from app.core.security import create_access_token
from app.main import app as fastapi_app
from app.models import Artisan, Consumer

probe_router = APIRouter(prefix="/_test_probe")


@probe_router.get("/consumer")
async def _probe_consumer(
    consumer: Annotated[Consumer, Depends(get_current_consumer)],
):
    return {"consumer_id": consumer.consumer_id, "public_id": consumer.public_id}


@probe_router.get("/artisan")
async def _probe_artisan(
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
):
    return {"artisan_id": artisan.artisan_id, "public_id": artisan.public_id}


@probe_router.get("/admin")
async def _probe_admin(
    admin: Annotated[AdminIdentity, Depends(require_admin)],
):
    return {"email": admin.email, "role": admin.role}


@probe_router.get("/admin-alias")
async def _probe_admin_alias(
    admin: Annotated[AdminIdentity, Depends(get_current_admin)],
):
    return {"email": admin.email, "role": admin.role}


fastapi_app.include_router(probe_router)


class Phase2AuthTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_path = os.path.join(self.temp_dir.name, "phase2_test.db")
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

        await db_module.init_db()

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

    async def test_consumer_register_login_and_duplicate_conflict(self) -> None:
        reg = await self.client.post(
            "/auth/register/consumer",
            json={
                "name": "Meera",
                "email": "meera@example.com",
                "password": "secret-password",
            },
        )
        self.assertEqual(reg.status_code, 201)
        data = reg.json()
        self.assertEqual(data["email"], "meera@example.com")
        self.assertNotIn("consumer_id", data)
        self.assertNotIn("password_hash", data)
        self.assertEqual(uuid.UUID(data["public_id"]).version, 4)

        dup = await self.client.post(
            "/auth/register/consumer",
            json={
                "name": "Meera Two",
                "email": "MEERA@example.com",
                "password": "secret-password",
            },
        )
        self.assertEqual(dup.status_code, 409)

        login = await self.client.post(
            "/auth/login",
            json={
                "email": "meera@example.com",
                "password": "secret-password",
                "role": "consumer",
            },
        )
        self.assertEqual(login.status_code, 200)
        token_data = login.json()
        self.assertEqual(token_data["token_type"], "bearer")
        self.assertEqual(token_data["role"], "consumer")

        me_res = await self.client.get(
            "/_test_probe/consumer",
            headers={"Authorization": f"Bearer {token_data['access_token']}"},
        )
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.json()["public_id"], data["public_id"])

    async def test_seller_register_defaults_pending_and_duplicate_conflict(self) -> None:
        reg = await self.client.post(
            "/auth/register/seller",
            json={
                "name": "Varanasi Loom",
                "email": "loom@example.com",
                "password": "loom-password",
                "district": "Varanasi",
                "craft": "Banarasi Saree",
            },
        )
        self.assertEqual(reg.status_code, 201)
        seller = reg.json()
        self.assertEqual(seller["verification_status"], "pending")
        self.assertNotIn("artisan_id", seller)
        self.assertNotIn("password_hash", seller)
        self.assertEqual(uuid.UUID(seller["public_id"]).version, 4)

        dup = await self.client.post(
            "/auth/register/seller",
            json={
                "name": "Varanasi Loom Dup",
                "email": "loom@example.com",
                "password": "loom-password",
                "district": "Varanasi",
                "craft": "Banarasi Saree",
            },
        )
        self.assertEqual(dup.status_code, 409)

        login = await self.client.post(
            "/auth/login",
            json={
                "email": "loom@example.com",
                "password": "loom-password",
                "role": "seller",
            },
        )
        self.assertEqual(login.status_code, 200)
        token = login.json()["access_token"]

        probe = await self.client.get(
            "/_test_probe/artisan",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(probe.status_code, 200)
        self.assertEqual(probe.json()["public_id"], seller["public_id"])

    async def test_unauthorized_and_wrong_role_rejections(self) -> None:
        # Missing token -> 401
        self.assertEqual((await self.client.get("/_test_probe/consumer")).status_code, 401)
        # Malformed token -> 401
        self.assertEqual(
            (
                await self.client.get(
                    "/_test_probe/consumer",
                    headers={"Authorization": "Bearer not-a-jwt"},
                )
            ).status_code,
            401,
        )
        # Expired token -> 401
        expired = create_access_token(
            subject="1",
            role="consumer",
            expires_delta=timedelta(minutes=-5),
        )
        self.assertEqual(
            (
                await self.client.get(
                    "/_test_probe/consumer",
                    headers={"Authorization": f"Bearer {expired}"},
                )
            ).status_code,
            401,
        )

        # Wrong role -> 403
        await self.client.post(
            "/auth/register/consumer",
            json={
                "name": "Buyer",
                "email": "buyer@example.com",
                "password": "buyer-password",
            },
        )
        consumer_token = (
            await self.client.post(
                "/auth/login",
                json={
                    "email": "buyer@example.com",
                    "password": "buyer-password",
                    "role": "consumer",
                },
            )
        ).json()["access_token"]

        self.assertEqual(
            (
                await self.client.get(
                    "/_test_probe/artisan",
                    headers={"Authorization": f"Bearer {consumer_token}"},
                )
            ).status_code,
            403,
        )
        self.assertEqual(
            (
                await self.client.get(
                    "/_test_probe/admin",
                    headers={"Authorization": f"Bearer {consumer_token}"},
                )
            ).status_code,
            403,
        )

    async def test_escalation_fields_rejected_and_demo_admin_auth(self) -> None:
        bad_consumer = await self.client.post(
            "/auth/register/consumer",
            json={
                "name": "Attacker",
                "email": "attacker@example.com",
                "password": "attacker-password",
                "role": "admin",
            },
        )
        self.assertEqual(bad_consumer.status_code, 422)

        bad_seller = await self.client.post(
            "/auth/register/seller",
            json={
                "name": "Fake Approved",
                "email": "fake@example.com",
                "password": "fake-password",
                "district": "Varanasi",
                "craft": "Banarasi Saree",
                "verification_status": "approved",
            },
        )
        self.assertEqual(bad_seller.status_code, 422)

        wrong_admin = await self.client.post(
            "/auth/login",
            json={
                "email": settings.demo_admin_email,
                "password": "wrong-admin-password",
                "role": "admin",
            },
        )
        self.assertEqual(wrong_admin.status_code, 401)

        ok_admin = await self.client.post(
            "/auth/login",
            json={
                "email": settings.demo_admin_email,
                "password": settings.demo_admin_password,
                "role": "admin",
            },
        )
        self.assertEqual(ok_admin.status_code, 200)
        admin_token = ok_admin.json()["access_token"]

        res_admin = await self.client.get(
            "/_test_probe/admin",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        res_alias = await self.client.get(
            "/_test_probe/admin-alias",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(res_admin.status_code, 200)
        self.assertEqual(res_admin.json()["role"], "admin")
        self.assertEqual(res_alias.status_code, 200)


if __name__ == "__main__":
    unittest.main()
