import hashlib
import logging
import math
import os
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import chromadb
from chromadb.errors import NotFoundError
from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.core.config import Settings, settings
from app.rag.embeddings import (
    EmbeddingClient,
    EmbeddingProviderError,
    build_embedding_client,
)

logger = logging.getLogger(__name__)

_TOKEN_RE = re.compile(r"[a-z0-9]+")

_STOPWORDS = frozenset(
    {
        "a",
        "an",
        "and",
        "are",
        "as",
        "at",
        "be",
        "by",
        "can",
        "do",
        "does",
        "for",
        "from",
        "how",
        "i",
        "in",
        "is",
        "it",
        "me",
        "my",
        "of",
        "on",
        "or",
        "tell",
        "that",
        "the",
        "this",
        "to",
        "was",
        "what",
        "when",
        "where",
        "which",
        "who",
        "why",
        "with",
        "you",
        "your",
    }
)


@dataclass(frozen=True)
class CulturalPassage:
    """Curated authoritative heritage passage with stable ID and real source URL."""

    doc_id: str
    title: str
    url: str
    content: str


@dataclass(frozen=True)
class DocumentChunk:
    """Chunked cultural passage ready for embedding and citation."""

    chunk_id: str
    doc_id: str
    chunk_index: int
    title: str
    url: str
    text: str


@dataclass(frozen=True)
class RetrievedChunk:
    """Scored chunk returned by retrieval."""

    title: str
    url: str
    excerpt: str
    score: float
    doc_id: str = ""
    chunk_id: str = ""


@dataclass(frozen=True)
class RetrievalOutcome:
    """Explicit retrieval result distinguishing semantic Chroma vs fallback."""

    chunks: list[RetrievedChunk]
    semantic_retrieval_used: bool
    retrieval_mode: Literal["semantic", "lexical_fallback", "none"]
    fallback_reason: str | None = None


CURATED_PASSAGES: tuple[CulturalPassage, ...] = (
    CulturalPassage(
        doc_id="gi-99-banaras-brocades-sarees",
        title="Geographical Indications Registry - Application No. 99 (Banaras Brocades and Sarees)",
        url="https://search.ipindia.gov.in/GIRPublic/Application/Details/99",
        content=(
            "Banaras Brocades and Sarees is registered under Geographical Indication (GI) "
            "Application No. 99 in India, covering handwoven silk brocades and sarees "
            "originating from Varanasi and neighboring districts in Uttar Pradesh. "
            "Artisans craft Banarasi sarees on traditional pit looms and handlooms by "
            "interlacing fine mulberry silk warp and weft threads with gold and silver zari "
            "threads using extra-weft brocade techniques such as kadhua and cutwork. "
            "Important: GI registration recognizes the regional craft category and geographical "
            "heritage; it does NOT authenticate, certify, or verify any individual product "
            "listing or seller offer on its own."
        ),
    ),
    CulturalPassage(
        doc_id="varanasi-nic-odop-banarasi-saree",
        title="District Varanasi Official Portal - Banarasi Saree (One District One Product)",
        url="https://varanasi.nic.in/en/one-district-one-product/",
        content=(
            "Under Uttar Pradesh's One District One Product (ODOP) initiative, Varanasi is "
            "recognized for the Banarasi Silk Saree craft. Traditional weavers in Varanasi "
            "produce Katan silk, Organza (Kora) with zari and silk, Georgette, and Shattir "
            "varieties featuring Mughal-inspired floral jal, bel, shikargah, and jangla motifs. "
            "Making a Banarasi saree involves yarn dyeing, warp preparation, naksha pattern "
            "design, loom setup, and intricate handloom weaving. Cultural heritage documentation "
            "describes weaving traditions and does not replace product-level evidence verification."
        ),
    ),
    CulturalPassage(
        doc_id="odop-up-banarasi-saree",
        title="One District One Product Uttar Pradesh - Varanasi Banarasi Silk Saree",
        url="https://odopup.in/en/product/banarasi-saree",
        content=(
            "The ODOP Uttar Pradesh portal highlights Varanasi's Banarasi Saree cluster as "
            "a flagship handloom heritage sector supporting artisan weavers, design training, "
            "and market access. Buyers comparing Banarasi saree offers should review both "
            "cultural origin context and each offer's independent SQL product evidence status."
        ),
    ),
    CulturalPassage(
        doc_id="odop-up-regional-directory",
        title="One District One Product Uttar Pradesh - Regional Craft Directory",
        url="https://odopup.in/en",
        content=(
            "Uttar Pradesh's One District One Product (ODOP) program documents district-level "
            "craft specialties across the state, including Varanasi Banarasi Silk Sarees, "
            "Lucknow Chikankari embroidery, Moradabad Metal Craft, and Bhadohi Handmade Carpets. "
            "Regional craft classification provides provenance context only and never certifies "
            "individual merchant inventory."
        ),
    ),
)


def validate_passages(passages: tuple[CulturalPassage, ...] = CURATED_PASSAGES) -> None:
    """Validate that curated passages have unique IDs, titles, and HTTPS URLs."""
    seen_ids: set[str] = set()
    for passage in passages:
        if not passage.doc_id.strip() or passage.doc_id in seen_ids:
            raise ValueError(f"Invalid or duplicate doc_id: {passage.doc_id!r}")
        seen_ids.add(passage.doc_id)
        if not passage.title.strip():
            raise ValueError(f"Missing title for doc_id {passage.doc_id!r}")
        if not passage.url.startswith("https://"):
            raise ValueError(f"Source URL must use https:// for {passage.doc_id!r}")
        if not passage.content.strip():
            raise ValueError(f"Empty content for doc_id {passage.doc_id!r}")


def compute_corpus_hash(passages: tuple[CulturalPassage, ...] = CURATED_PASSAGES) -> str:
    """Compute a deterministic hash of curated passages for drift detection."""
    hasher = hashlib.sha256()
    for passage in passages:
        hasher.update(passage.doc_id.encode("utf-8"))
        hasher.update(b"\x00")
        hasher.update(passage.title.encode("utf-8"))
        hasher.update(b"\x00")
        hasher.update(passage.url.encode("utf-8"))
        hasher.update(b"\x00")
        hasher.update(passage.content.encode("utf-8"))
        hasher.update(b"\n")
    return hasher.hexdigest()[:16]


def build_document_chunks(
    *,
    chunk_size: int,
    chunk_overlap: int,
    passages: tuple[CulturalPassage, ...] = CURATED_PASSAGES,
) -> list[DocumentChunk]:
    """Validate and split curated heritage passages into deterministic chunks."""
    validate_passages(passages)
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
    )
    chunks: list[DocumentChunk] = []
    for passage in passages:
        parts = [part.strip() for part in splitter.split_text(passage.content) if part.strip()]
        for idx, part in enumerate(parts):
            chunks.append(
                DocumentChunk(
                    chunk_id=f"{passage.doc_id}::chunk-{idx}",
                    doc_id=passage.doc_id,
                    chunk_index=idx,
                    title=passage.title,
                    url=passage.url,
                    text=part,
                )
            )
    return chunks


def _get_chroma_client(persist_dir: str) -> chromadb.api.ClientAPI:
    Path(persist_dir).mkdir(parents=True, exist_ok=True)
    return chromadb.PersistentClient(path=persist_dir)


async def index_cultural_corpus(
    *,
    cfg: Settings | None = None,
    embedding_client: EmbeddingClient | None = None,
    recreate: bool = True,
) -> dict[str, object]:
    """Embed curated chunks and persist them in a cosine ChromaDB collection."""
    active_cfg = cfg or settings
    client_embedder = embedding_client or build_embedding_client(
        active_cfg,
        task="document",
    )
    chunks = build_document_chunks(
        chunk_size=active_cfg.rag_chunk_size,
        chunk_overlap=active_cfg.rag_chunk_overlap,
    )
    if not chunks:
        raise ValueError("No curated document chunks available to index.")

    embeddings = await client_embedder.embed_documents(
        [chunk.text for chunk in chunks],
        titles=[chunk.title for chunk in chunks],
    )
    embedding_dim = len(embeddings[0])
    corpus_hash = compute_corpus_hash()

    chroma_client = _get_chroma_client(active_cfg.chroma_persist_dir)
    if recreate:
        try:
            chroma_client.delete_collection(active_cfg.chroma_collection)
        except (NotFoundError, ValueError):
            pass

    collection = chroma_client.get_or_create_collection(
        name=active_cfg.chroma_collection,
        metadata={
            "hnsw:space": "cosine",
            "embedding_provider": active_cfg.embedding_provider,
            "embedding_model": active_cfg.embedding_model,
            "embedding_dim": embedding_dim,
            "chunk_size": active_cfg.rag_chunk_size,
            "chunk_overlap": active_cfg.rag_chunk_overlap,
            "corpus_hash": corpus_hash,
        },
    )
    collection.upsert(
        ids=[chunk.chunk_id for chunk in chunks],
        documents=[chunk.text for chunk in chunks],
        embeddings=embeddings,
        metadatas=[
            {
                "doc_id": chunk.doc_id,
                "chunk_index": chunk.chunk_index,
                "title": chunk.title,
                "url": chunk.url,
            }
            for chunk in chunks
        ],
    )

    return {
        "collection": active_cfg.chroma_collection,
        "persist_dir": active_cfg.chroma_persist_dir,
        "chunks_indexed": len(chunks),
        "embedding_provider": active_cfg.embedding_provider,
        "embedding_model": active_cfg.embedding_model,
        "embedding_dim": embedding_dim,
        "corpus_hash": corpus_hash,
    }


def _validate_collection_compatibility(
    collection_metadata: dict | None,
    active_cfg: Settings,
) -> int:
    meta = collection_metadata or {}
    expected_corpus_hash = compute_corpus_hash()
    checks = (
        ("hnsw:space", "cosine"),
        ("embedding_provider", active_cfg.embedding_provider),
        ("embedding_model", active_cfg.embedding_model),
        ("chunk_size", active_cfg.rag_chunk_size),
        ("chunk_overlap", active_cfg.rag_chunk_overlap),
        ("corpus_hash", expected_corpus_hash),
    )
    for key, expected in checks:
        if meta.get(key) != expected:
            raise EmbeddingProviderError(
                "chroma_index_stale_or_mismatched",
                f"Chroma index metadata mismatch for '{key}': expected {expected!r}, got {meta.get(key)!r}. Explicit reindex required.",
            )

    recorded_dim = meta.get("embedding_dim")
    if not isinstance(recorded_dim, int) or recorded_dim <= 0:
        raise EmbeddingProviderError(
            "chroma_index_stale_or_mismatched",
            "Chroma index missing valid 'embedding_dim' metadata. Explicit reindex required.",
        )
    return recorded_dim


async def _retrieve_semantic_chunks(
    query: str,
    *,
    cfg: Settings,
    embedding_client: EmbeddingClient | None = None,
) -> list[RetrievedChunk]:
    client_embedder = embedding_client or build_embedding_client(cfg, task="query")

    persist_path = Path(cfg.chroma_persist_dir)
    if not persist_path.exists() or not any(persist_path.iterdir()):
        raise EmbeddingProviderError(
            "chroma_index_missing",
            f"Chroma index directory '{cfg.chroma_persist_dir}' is missing or empty. Run reindex first.",
        )

    chroma_client = chromadb.PersistentClient(path=str(persist_path))
    try:
        collection = chroma_client.get_collection(name=cfg.chroma_collection)
    except (NotFoundError, ValueError) as exc:
        raise EmbeddingProviderError(
            "chroma_index_missing",
            f"Chroma collection '{cfg.chroma_collection}' does not exist. Run reindex first.",
        ) from exc

    count = collection.count()
    if count <= 0:
        raise EmbeddingProviderError(
            "chroma_index_missing",
            f"Chroma collection '{cfg.chroma_collection}' is empty. Run reindex first.",
        )

    recorded_dim = _validate_collection_compatibility(collection.metadata, cfg)
    query_embedding = await client_embedder.embed_query(query)
    if len(query_embedding) != recorded_dim:
        raise EmbeddingProviderError(
            "embedding_dimension_mismatch",
            f"Query embedding dimension {len(query_embedding)} does not match index dimension {recorded_dim}. Explicit reindex required.",
        )

    n_results = min(max(cfg.rag_top_k * 2, cfg.rag_top_k), count)
    try:
        result = collection.query(
            query_embeddings=[query_embedding],
            n_results=n_results,
            include=["documents", "metadatas", "distances"],
        )
    except Exception as exc:
        raise EmbeddingProviderError(
            "chroma_query_error",
            f"ChromaDB cosine query failed: {exc}",
        ) from exc

    ids = (result.get("ids") or [[]])[0]
    docs = (result.get("documents") or [[]])[0]
    metadatas = (result.get("metadatas") or [[]])[0]
    distances = (result.get("distances") or [[]])[0]

    candidates: list[RetrievedChunk] = []
    for chunk_id, doc_text, meta, distance in zip(ids, docs, metadatas, distances):
        # Chroma cosine distance = 1 - cosine_similarity
        similarity = max(0.0, min(1.0, 1.0 - float(distance)))
        if similarity < cfg.rag_min_similarity:
            continue
        meta_dict = meta or {}
        candidates.append(
            RetrievedChunk(
                title=str(meta_dict.get("title", "")),
                url=str(meta_dict.get("url", "")),
                excerpt=str(doc_text),
                score=round(similarity, 4),
                doc_id=str(meta_dict.get("doc_id", "")),
                chunk_id=str(chunk_id),
            )
        )

    candidates.sort(key=lambda item: item.score, reverse=True)
    deduped: list[RetrievedChunk] = []
    seen_urls: set[str] = set()
    for chunk in candidates:
        if chunk.url in seen_urls:
            continue
        seen_urls.add(chunk.url)
        deduped.append(chunk)
        if len(deduped) >= cfg.rag_top_k:
            break
    return deduped


def _tokenize(text: str) -> list[str]:
    tokens = _TOKEN_RE.findall(text.lower())
    return [tok for tok in tokens if tok not in _STOPWORDS and len(tok) > 1]


def retrieve_lexical_fallback(
    query: str,
    *,
    top_k: int = 3,
    min_score: float = 0.08,
    chunk_size: int = 450,
    chunk_overlap: int = 60,
) -> list[RetrievedChunk]:
    """Offline lexical fallback used strictly when semantic embedding retrieval is unavailable."""
    chunks = build_document_chunks(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
    )
    indexed: list[tuple[DocumentChunk, set[str]]] = [
        (chunk, set(_tokenize(f"{chunk.title} {chunk.text}")))
        for chunk in chunks
    ]
    doc_freq: dict[str, int] = {}
    total_docs = len(indexed)
    for _, token_set in indexed:
        for token in token_set:
            doc_freq[token] = doc_freq.get(token, 0) + 1
    idf_map = {
        token: math.log((1 + total_docs) / (1 + freq)) + 1.0
        for token, freq in doc_freq.items()
    }

    query_tokens = set(_tokenize(query))
    if not query_tokens:
        return []

    query_weight_sum = sum(idf_map.get(tok, 1.0) for tok in query_tokens)
    scored: list[RetrievedChunk] = []
    for chunk, chunk_tokens in indexed:
        overlap = query_tokens & chunk_tokens
        if not overlap:
            continue
        matched_weight = sum(idf_map.get(tok, 1.0) for tok in overlap)
        score = matched_weight / max(query_weight_sum, 1.0)
        if score >= min_score:
            scored.append(
                RetrievedChunk(
                    title=chunk.title,
                    url=chunk.url,
                    excerpt=chunk.text,
                    score=round(score, 4),
                    doc_id=chunk.doc_id,
                    chunk_id=chunk.chunk_id,
                )
            )

    scored.sort(key=lambda item: item.score, reverse=True)
    deduped: list[RetrievedChunk] = []
    seen_urls: set[str] = set()
    for chunk in scored:
        if chunk.url in seen_urls:
            continue
        seen_urls.add(chunk.url)
        deduped.append(chunk)
        if len(deduped) >= top_k:
            break
    return deduped


async def retrieve_cultural_context(
    query: str,
    *,
    cfg: Settings | None = None,
    embedding_client: EmbeddingClient | None = None,
) -> RetrievalOutcome:
    """Retrieve cultural chunks using ChromaDB + embeddings, with honest fallback."""
    active_cfg = cfg or settings
    if not query.strip():
        return RetrievalOutcome(
            chunks=[],
            semantic_retrieval_used=False,
            retrieval_mode="none",
            fallback_reason="empty_query",
        )

    try:
        semantic_chunks = await _retrieve_semantic_chunks(
            query,
            cfg=active_cfg,
            embedding_client=embedding_client,
        )
        return RetrievalOutcome(
            chunks=semantic_chunks,
            semantic_retrieval_used=True,
            retrieval_mode="semantic",
            fallback_reason=None,
        )
    except EmbeddingProviderError as exc:
        logger.warning(
            "Semantic retrieval unavailable (%s); falling back to lexical retrieval: %s",
            exc.reason,
            exc,
        )
        fallback_chunks = retrieve_lexical_fallback(
            query,
            top_k=active_cfg.rag_top_k,
            chunk_size=active_cfg.rag_chunk_size,
            chunk_overlap=active_cfg.rag_chunk_overlap,
        )
        return RetrievalOutcome(
            chunks=fallback_chunks,
            semantic_retrieval_used=False,
            retrieval_mode="lexical_fallback" if fallback_chunks else "none",
            fallback_reason=exc.reason,
        )


def retrieve_passages(
    query: str,
    top_k: int = 3,
    min_score: float = 0.08,
) -> list[RetrievedChunk]:
    """Legacy synchronous lexical helper retained only for explicit offline fallback callers."""
    return retrieve_lexical_fallback(
        query,
        top_k=top_k,
        min_score=min_score,
        chunk_size=settings.rag_chunk_size,
        chunk_overlap=settings.rag_chunk_overlap,
    )
