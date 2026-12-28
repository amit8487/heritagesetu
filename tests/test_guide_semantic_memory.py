import math
import os
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import chromadb
import httpx
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel, select
from sqlmodel.ext.asyncio.session import AsyncSession

import app.database as db_module
from app.core.config import Settings, settings
from app.main import app as fastapi_app
from app.models import GuideMessage, GuideMessageRole
from app.rag.embeddings import GoogleGeminiEmbeddingClient
from app.rag.retrieval import index_cultural_corpus, retrieve_cultural_context
from app.seed import SYNTHETIC_DEMO_PASSWORD, seed_demo_data


def _normalize(vec: list[float]) -> list[float]:
    norm = math.sqrt(sum(v * v for v in vec))
    return [v / norm for v in vec] if norm > 0 else vec


class DeterministicSemanticEmbedder:
    """Deterministic 4-D test embedder mapping paraphrases/synonyms to close vectors."""

    def __init__(self, dim: int = 4) -> None:
        self.dim = dim

    def _embed_one(self, text: str) -> list[float]:
        t = text.lower()
        # Axis 0: weaving / crafting / loom / brocade / silk production
        # Axis 1: GI registry / certification / verification
        # Axis 2: Varanasi / ODOP / motifs / Katan
        # Axis 3: UP craft directory (Chikankari / Moradabad / Bhadohi)
        v0 = 1.0 if any(k in t for k in ("loom", "weav", "made", "craft", "textile", "silk", "zari", "brocade", "fabric")) else 0.05
        v1 = 1.0 if any(k in t for k in ("gi", "geographical indication", "certif", "authent", "verif", "registry", "99")) else 0.05
        v2 = 1.0 if any(k in t for k in ("varanasi", "katan", "organza", "motif", "banarasi")) else 0.05
        v3 = 1.0 if any(k in t for k in ("chikankari", "moradabad", "bhadohi", "directory", "carpet")) else 0.05
        if all(x == 0.05 for x in (v0, v1, v2, v3)):
            base = [0.0] * self.dim
            base[-1] = 1.0
            return base
        vec = [v0, v1, v2, v3]
        if self.dim > 4:
            vec.extend([0.0] * (self.dim - 4))
        return _normalize(vec[: self.dim])

    async def embed_documents(
        self,
        texts: list[str],
        titles: list[str] | None = None,
    ) -> list[list[float]]:
        merged = [
            f"{titles[i]} {texts[i]}" if titles and i < len(titles) else texts[i]
            for i in range(len(texts))
        ]
        return [self._embed_one(item) for item in merged]

    async def embed_query(self, text: str) -> list[float]:
        return self._embed_one(text)


class GuideSemanticMemoryTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_path = os.path.join(self.temp_dir.name, "guide_rag_test.db")
        self.chroma_dir = os.path.join(self.temp_dir.name, "chroma_index")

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
        self.orig_settings = (
            settings.adaption_enabled,
            settings.enable_external_llm,
            settings.adaption_api_key,
            settings.adaption_model,
            settings.enable_external_embeddings,
            settings.embedding_provider,
            settings.embedding_model,
            settings.embedding_api_key,
            settings.embedding_base_url,
            settings.chroma_persist_dir,
            settings.chroma_collection,
            settings.rag_top_k,
            settings.rag_min_similarity,
            settings.rag_memory_max_turns,
            settings.rag_enable_semantic_retrieval,
        )

        db_module.engine = self.test_engine
        db_module.async_session_factory = self.test_session_factory

        settings.adaption_enabled = False
        settings.enable_external_llm = False
        settings.adaption_api_key = ""
        settings.adaption_model = "qwen4-35b-a3b"
        settings.enable_external_embeddings = False
        settings.embedding_provider = "google"
        settings.embedding_model = "gemini-embedding-001"
        settings.embedding_api_key = ""
        settings.embedding_base_url = ""
        settings.chroma_persist_dir = self.chroma_dir
        settings.chroma_collection = "test_heritagesetu_culture"
        settings.rag_top_k = 4
        settings.rag_min_similarity = 0.55
        settings.rag_memory_max_turns = 2
        settings.rag_enable_semantic_retrieval = True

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
            settings.adaption_api_key,
            settings.adaption_model,
            settings.enable_external_embeddings,
            settings.embedding_provider,
            settings.embedding_model,
            settings.embedding_api_key,
            settings.embedding_base_url,
            settings.chroma_persist_dir,
            settings.chroma_collection,
            settings.rag_top_k,
            settings.rag_min_similarity,
            settings.rag_memory_max_turns,
            settings.rag_enable_semantic_retrieval,
        ) = self.orig_settings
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

    def _mock_qwen_client(self, reply_text: str) -> MagicMock:
        mock_client = MagicMock()
        mock_client.chat.completions.create = AsyncMock(
            return_value=SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content=reply_text))]
            )
        )
        mock_client.close = AsyncMock()
        return mock_client

    async def test_1_chroma_cosine_semantic_paraphrase_and_qwen_generation(self) -> None:
        embedder = DeterministicSemanticEmbedder(dim=4)
        settings.enable_external_embeddings = True
        settings.embedding_api_key = "synthetic-google-key"

        index_summary = await index_cultural_corpus(
            cfg=settings,
            embedding_client=embedder,
            recreate=True,
        )
        self.assertGreaterEqual(index_summary["chunks_indexed"], 4)
        self.assertEqual(index_summary["embedding_dim"], 4)

        chroma_client = chromadb.PersistentClient(path=self.chroma_dir)
        collection = chroma_client.get_collection(settings.chroma_collection)
        self.assertEqual(collection.metadata["hnsw:space"], "cosine")
        stored = collection.get(include=["embeddings", "metadatas"])
        self.assertEqual(len(stored["ids"]), index_summary["chunks_indexed"])
        self.assertEqual(len(stored["embeddings"][0]), 4)

        mock_qwen = self._mock_qwen_client(
            "Handcrafted silk textiles from Varanasi are woven on traditional looms with zari."
        )
        with (
            patch("app.rag.embeddings.build_embedding_client", return_value=embedder),
            patch("app.rag.retrieval.build_embedding_client", return_value=embedder),
            patch.object(settings, "adaption_enabled", True),
            patch.object(settings, "enable_external_llm", True),
            patch.object(settings, "adaption_api_key", "synthetic-adaption-key"),
            patch("app.rag.generation.adaption.AsyncAdaption", return_value=mock_qwen),
        ):
            # Paraphrase with zero exact token overlap against "pit-loom" / "extra-weft"
            res = await self.client.post(
                "/guide/ask",
                json={"question": "How are heritage textiles crafted on wooden looms?"},
            )

        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["semantic_retrieval_used"])
        self.assertEqual(body["retrieval_mode"], "semantic")
        self.assertFalse(body["used_fallback"])
        self.assertGreaterEqual(len(body["sources"]), 1)
        self.assertIsNotNone(body["sources"][0]["score"])
        self.assertIn("woven", body["answer"])
        mock_qwen.chat.completions.create.assert_awaited_once()
        called_kwargs = mock_qwen.chat.completions.create.call_args.kwargs
        self.assertEqual(called_kwargs["model"], "qwen4-35b-a3b")

    async def test_2_conversation_memory_coreference_isolation_and_retention(self) -> None:
        embedder = DeterministicSemanticEmbedder(dim=4)
        settings.enable_external_embeddings = True
        settings.embedding_api_key = "synthetic-google-key"
        await index_cultural_corpus(cfg=settings, embedding_client=embedder, recreate=True)

        buyer_token = await self._login(
            "asha.buyer.demo@example.com",
            SYNTHETIC_DEMO_PASSWORD,
            "consumer",
        )
        headers = {"Authorization": f"Bearer {buyer_token}"}

        with patch("app.rag.retrieval.build_embedding_client", return_value=embedder):
            turn1 = await self.client.post(
                "/guide/ask",
                headers=headers,
                json={"question": "Tell me about Banarasi sarees"},
            )
            self.assertEqual(turn1.status_code, 200)
            conv_id = turn1.json()["conversation_id"]
            self.assertTrue(conv_id)

            turn2 = await self.client.post(
                "/guide/ask",
                headers=headers,
                json={
                    "question": "How is it made?",
                    "conversation_id": conv_id,
                },
            )
            self.assertEqual(turn2.status_code, 200)
            body2 = turn2.json()
            self.assertEqual(body2["conversation_id"], conv_id)
            self.assertTrue(body2["semantic_retrieval_used"])
            self.assertFalse(body2["needs_clarification"])
            self.assertGreaterEqual(len(body2["sources"]), 1)
            self.assertIn("loom", body2["answer"].lower())

            # Different conversation without prior context cannot inherit "Banarasi sarees"
            fresh = await self.client.post(
                "/guide/ask",
                headers=headers,
                json={"question": "How is it made?"},
            )
            self.assertEqual(fresh.status_code, 200)
            self.assertTrue(fresh.json()["needs_clarification"])
            self.assertNotEqual(fresh.json()["conversation_id"], conv_id)

            # Bounded retention: rag_memory_max_turns=2 -> max 4 messages after 3rd turn
            turn3 = await self.client.post(
                "/guide/ask",
                headers=headers,
                json={
                    "question": "Is GI registration part of it?",
                    "conversation_id": conv_id,
                },
            )
            self.assertEqual(turn3.status_code, 200)

        async with self.test_session_factory() as session:
            msgs = list(
                (
                    await session.exec(
                        select(GuideMessage)
                        .where(GuideMessage.conversation_id == conv_id)
                        .order_by(GuideMessage.message_id.asc())
                    )
                ).all()
            )
            self.assertLessEqual(len(msgs), 4)
            user_msgs = [m for m in msgs if m.role == GuideMessageRole.USER]
            self.assertEqual(user_msgs[0].original_text, "How is it made?")
            self.assertIn("Banarasi sarees", user_msgs[0].standalone_query)

    async def test_3_sql_price_filter_and_no_gi_certification_with_semantic_retrieval(self) -> None:
        embedder = DeterministicSemanticEmbedder(dim=4)
        settings.enable_external_embeddings = True
        settings.embedding_api_key = "synthetic-google-key"
        await index_cultural_corpus(cfg=settings, embedding_client=embedder, recreate=True)

        with patch("app.rag.retrieval.build_embedding_client", return_value=embedder):
            price_res = await self.client.post(
                "/guide/ask",
                json={"question": "Show Banarasi saree offers under ₹2200", "design_id": 10},
            )
            self.assertEqual(price_res.status_code, 200)
            offers = price_res.json()["matched_offers"]
            self.assertEqual([o["offer_id"] for o in offers], [101])
            self.assertEqual(offers[0]["price_inr"], 2000)

            gi_res = await self.client.post(
                "/guide/ask",
                json={
                    "question": "Is offer 101 certified genuine because of GI 99?",
                    "offer_ids": [101],
                },
            )
            self.assertEqual(gi_res.status_code, 200)
            gi_body = gi_res.json()
            self.assertTrue(gi_body["semantic_retrieval_used"])
            self.assertEqual(gi_body["matched_offers"][0]["product_evidence_status"], "pending")
            self.assertIn("cannot", gi_body["answer"].lower())

    async def test_4_failure_modes_missing_key_index_dimension_mismatch_auth_and_restart(self) -> None:
        # Empty / blank question -> 422
        empty_res = await self.client.post("/guide/ask", json={"question": "   "})
        self.assertEqual(empty_res.status_code, 422)

        # Missing API key when external embeddings enabled -> honest fallback, semantic=False
        settings.enable_external_embeddings = True
        settings.embedding_api_key = ""
        no_key = await self.client.post(
            "/guide/ask",
            json={"question": "Tell me about Banarasi saree GI heritage."},
        )
        self.assertEqual(no_key.status_code, 200)
        self.assertFalse(no_key.json()["semantic_retrieval_used"])
        self.assertTrue(no_key.json()["used_fallback"])
        self.assertEqual(no_key.json()["fallback_reason"], "embedding_api_key_missing")

        # Missing Chroma index when key is set -> honest fallback + redacted warning log
        settings.embedding_api_key = "synthetic-key"
        with self.assertLogs("app.rag.retrieval", level="WARNING") as log_ctx:
            missing_idx = await self.client.post(
                "/guide/ask",
                json={"question": "Tell me about Banarasi saree GI heritage."},
            )
        self.assertEqual(missing_idx.status_code, 200)
        self.assertFalse(missing_idx.json()["semantic_retrieval_used"])
        self.assertEqual(missing_idx.json()["fallback_reason"], "chroma_index_missing")
        joined_logs = "\n".join(log_ctx.output)
        self.assertIn("chroma_index_missing", joined_logs)
        self.assertNotIn("synthetic-key", joined_logs)

        # Build index with dim=4, then query with dim=8 -> stale/dimension mismatch detected
        embedder_4 = DeterministicSemanticEmbedder(dim=4)
        await index_cultural_corpus(cfg=settings, embedding_client=embedder_4, recreate=True)

        embedder_8 = DeterministicSemanticEmbedder(dim=8)
        mismatch_outcome = await retrieve_cultural_context(
            "Banarasi saree weaving",
            cfg=settings,
            embedding_client=embedder_8,
        )
        self.assertFalse(mismatch_outcome.semantic_retrieval_used)
        self.assertEqual(mismatch_outcome.fallback_reason, "embedding_dimension_mismatch")

        # Changing configured embedding model without reindexing -> stale index detected
        old_model = settings.embedding_model
        settings.embedding_model = "different-embedding-model"
        stale_outcome = await retrieve_cultural_context(
            "Banarasi saree weaving",
            cfg=settings,
            embedding_client=embedder_4,
        )
        self.assertFalse(stale_outcome.semantic_retrieval_used)
        self.assertEqual(stale_outcome.fallback_reason, "chroma_index_stale_or_mismatched")
        settings.embedding_model = old_model

        # Irrelevant query with orthogonal vector below rag_min_similarity -> insufficient evidence
        settings.rag_min_similarity = 0.85
        with patch("app.rag.retrieval.build_embedding_client", return_value=embedder_4):
            irrelevant = await self.client.post(
                "/guide/ask",
                json={"question": "Explain quantum computing qubits and superconductors"},
            )
        self.assertEqual(irrelevant.status_code, 200)
        self.assertEqual(irrelevant.json()["sources"], [])
        self.assertIn("insufficient", irrelevant.json()["answer"].lower())
        settings.rag_min_similarity = 0.55

        # Unauthorized & cross-user conversation isolation
        buyer1_token = await self._login(
            "asha.buyer.demo@example.com",
            SYNTHETIC_DEMO_PASSWORD,
            "consumer",
        )
        await self.client.post(
            "/auth/register/consumer",
            json={
                "name": "Second User",
                "email": "second.guide@example.com",
                "password": "second-password",
            },
        )
        buyer2_token = await self._login(
            "second.guide@example.com",
            "second-password",
            "consumer",
        )

        with patch("app.rag.retrieval.build_embedding_client", return_value=embedder_4):
            c1 = await self.client.post(
                "/guide/ask",
                headers={"Authorization": f"Bearer {buyer1_token}"},
                json={"question": "Tell me about Banarasi sarees"},
            )
            conv_id = c1.json()["conversation_id"]

            # Cross-user -> 403
            c2 = await self.client.post(
                "/guide/ask",
                headers={"Authorization": f"Bearer {buyer2_token}"},
                json={"question": "How is it made?", "conversation_id": conv_id},
            )
            self.assertEqual(c2.status_code, 403)

            # Anonymous accessing authenticated conversation -> 403
            anon = await self.client.post(
                "/guide/ask",
                json={"question": "How is it made?", "conversation_id": conv_id},
            )
            self.assertEqual(anon.status_code, 403)

            # Invalid JWT -> 401
            bad_auth = await self.client.post(
                "/guide/ask",
                headers={"Authorization": "Bearer invalid.jwt.token"},
                json={"question": "How is it made?", "conversation_id": conv_id},
            )
            self.assertEqual(bad_auth.status_code, 401)

            # Missing conversation ID -> 404
            missing_conv = await self.client.post(
                "/guide/ask",
                headers={"Authorization": f"Bearer {buyer1_token}"},
                json={"question": "Hello?", "conversation_id": "nonexistent-conv-id"},
            )
            self.assertEqual(missing_conv.status_code, 404)

        # Simulated restart persistence: fresh SQLAlchemy engine + fresh session factory + persisted Chroma
        await self.test_engine.dispose()
        restarted_engine = create_async_engine(f"sqlite+aiosqlite:///{self.db_path}", echo=False)
        restarted_factory = async_sessionmaker(
            bind=restarted_engine,
            class_=AsyncSession,
            expire_on_commit=False,
        )
        db_module.engine = restarted_engine
        db_module.async_session_factory = restarted_factory
        self.test_engine = restarted_engine
        self.test_session_factory = restarted_factory

        with patch("app.rag.retrieval.build_embedding_client", return_value=embedder_4):
            after_restart = await self.client.post(
                "/guide/ask",
                headers={"Authorization": f"Bearer {buyer1_token}"},
                json={"question": "How is it made?", "conversation_id": conv_id},
            )
        self.assertEqual(after_restart.status_code, 200)
        self.assertTrue(after_restart.json()["semantic_retrieval_used"])
        self.assertFalse(after_restart.json()["needs_clarification"])
        self.assertGreaterEqual(len(after_restart.json()["sources"]), 1)

    async def test_5_google_gemini_rest_client_payload_and_error_handling(self) -> None:
        captured: list[dict] = []

        def _handler(request: httpx.Request) -> httpx.Response:
            captured.append(
                {
                    "url": str(request.url),
                    "api_key": request.headers.get("x-goog-api-key"),
                }
            )
            if str(request.url).endswith(":batchEmbedContents"):
                return httpx.Response(
                    200,
                    json={"embeddings": [{"values": [0.1, 0.2, 0.3]}]},
                )
            if str(request.url).endswith(":embedContent"):
                return httpx.Response(
                    200,
                    json={"embedding": {"values": [0.4, 0.5, 0.6]}},
                )
            return httpx.Response(500, json={"error": "unexpected"})

        transport = httpx.MockTransport(_handler)
        client = GoogleGeminiEmbeddingClient(
            api_key="test-google-key",
            model="gemini-embedding-001",
        )
        orig_async_client = httpx.AsyncClient
        with patch(
            "app.rag.embeddings.httpx.AsyncClient",
            side_effect=lambda *args, **kwargs: orig_async_client(
                *args, transport=transport, **kwargs
            ),
        ):
            doc_vecs = await client.embed_documents(["Banarasi silk"], titles=["GI 99"])
            query_vec = await client.embed_query("How is it woven?")

        self.assertEqual(doc_vecs, [[0.1, 0.2, 0.3]])
        self.assertEqual(query_vec, [0.4, 0.5, 0.6])
        self.assertEqual(captured[0]["api_key"], "test-google-key")
        self.assertIn("models/gemini-embedding-001:batchEmbedContents", captured[0]["url"])
        self.assertIn("models/gemini-embedding-001:embedContent", captured[1]["url"])

        # Network error during query embedding falls back cleanly without 500
        settings.enable_external_embeddings = True
        settings.embedding_api_key = "synthetic-key"
        await index_cultural_corpus(
            cfg=settings,
            embedding_client=DeterministicSemanticEmbedder(dim=4),
            recreate=True,
        )
        failing_client = GoogleGeminiEmbeddingClient(
            api_key="synthetic-key",
            model="gemini-embedding-001",
        )

        def _fail_handler(_request: httpx.Request) -> httpx.Response:
            raise httpx.ConnectError("Simulated network failure")

        fail_transport = httpx.MockTransport(_fail_handler)
        with (
            patch(
                "app.rag.embeddings.httpx.AsyncClient",
                side_effect=lambda *args, **kwargs: orig_async_client(
                    *args, transport=fail_transport, **kwargs
                ),
            ),
            patch("app.rag.retrieval.build_embedding_client", return_value=failing_client),
        ):
            res = await self.client.post(
                "/guide/ask",
                json={"question": "Tell me about Banarasi saree GI heritage."},
            )
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.json()["semantic_retrieval_used"])
        self.assertTrue(res.json()["used_fallback"])
        self.assertEqual(res.json()["fallback_reason"], "embedding_network_error")


if __name__ == "__main__":
    unittest.main()
