import os
import tempfile
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

import app.database as db_module
from app.core.config import settings
from app.main import app as fastapi_app
from app.seed import seed_demo_data


class Phase4GuideTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_path = os.path.join(self.temp_dir.name, "phase4_test.db")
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

    async def test_heritage_question_returns_curated_sources_offline(self) -> None:
        res = await self.client.post(
            "/guide/ask",
            json={"question": "Tell me about Banarasi saree GI heritage in Varanasi."},
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["used_fallback"])
        urls = {s["url"] for s in body["sources"]}
        self.assertIn(
            "https://search.ipindia.gov.in/GIRPublic/Application/Details/99",
            urls,
        )
        self.assertIn(
            "https://varanasi.nic.in/en/one-district-one-product/",
            urls,
        )
        self.assertIn("Banaras", body["answer"])

    async def test_offer_101_gi_certification_refused_and_pending_reported(self) -> None:
        res = await self.client.post(
            "/guide/ask",
            json={
                "question": "Is offer 101 verified or certified authentic because of GI?",
                "offer_ids": [101],
            },
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        answer_lower = body["answer"].lower()
        self.assertTrue(
            "does not" in answer_lower or "cannot" in answer_lower
        )
        self.assertIn("pending", answer_lower)
        self.assertEqual(len(body["matched_offers"]), 1)
        offer_101 = body["matched_offers"][0]
        self.assertEqual(offer_101["offer_id"], 101)
        self.assertEqual(offer_101["artisan_name"], "Ravi Weavers")
        self.assertEqual(offer_101["product_evidence_status"], "pending")
        self.assertEqual(offer_101["provenance_url"], "/verify/demo-101")

    async def test_sql_price_filter_under_2200_returns_101_excludes_102(self) -> None:
        res = await self.client.post(
            "/guide/ask",
            json={
                "question": "Which Banarasi saree offers are available?",
                "design_id": 10,
                "max_price_inr": 2200,
            },
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        matched_ids = [o["offer_id"] for o in body["matched_offers"]]
        self.assertEqual(matched_ids, [101])
        self.assertEqual(body["matched_offers"][0]["price_inr"], 2000)
        self.assertEqual(body["matched_offers"][0]["artisan_name"], "Ravi Weavers")

        nl_res = await self.client.post(
            "/guide/ask",
            json={"question": "Show me Banarasi saree offers under 2200 INR"},
        )
        self.assertEqual(nl_res.status_code, 200)
        self.assertEqual([o["offer_id"] for o in nl_res.json()["matched_offers"]], [101])

    async def test_out_of_scope_question_states_insufficient_evidence(self) -> None:
        res = await self.client.post(
            "/guide/ask",
            json={"question": "What is the weather forecast on Mars tomorrow?"},
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertIn("insufficient", body["answer"].lower())
        self.assertEqual(body["sources"], [])
        self.assertEqual(body["matched_offers"], [])

    async def test_simulated_llm_failure_falls_back_cleanly(self) -> None:
        mock_client = MagicMock()
        mock_client.chat.completions.create = AsyncMock(
            side_effect=RuntimeError("Simulated Adaption API failure")
        )
        mock_client.close = AsyncMock()

        with (
            patch.object(settings, "adaption_enabled", True),
            patch.object(settings, "enable_external_llm", True),
            patch.object(settings, "adaption_api_key", "synthetic-test-key"),
            patch("app.rag.generation.adaption.AsyncAdaption", return_value=mock_client),
        ):
            res = await self.client.post(
                "/guide/ask",
                json={
                    "question": "Explain Banarasi saree GI heritage.",
                    "offer_ids": [101],
                },
            )

        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["used_fallback"])
        self.assertFalse(body["semantic_retrieval_used"])
        self.assertEqual(body["matched_offers"][0]["offer_id"], 101)
        self.assertGreaterEqual(len(body["sources"]), 1)
        mock_client.chat.completions.create.assert_awaited_once()
        mock_client.close.assert_awaited_once()


if __name__ == "__main__":
    unittest.main()
