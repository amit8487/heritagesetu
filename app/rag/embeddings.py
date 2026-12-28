import logging
from typing import Literal, Protocol

import httpx

from app.core.config import Settings

logger = logging.getLogger(__name__)

DEFAULT_GOOGLE_BASE_URL = "https://generativelanguage.googleapis.com/v1beta"


class EmbeddingProviderError(Exception):
    """Raised when an external embedding provider cannot produce valid vectors."""

    def __init__(self, reason: str, message: str) -> None:
        super().__init__(message)
        self.reason = reason


class EmbeddingClient(Protocol):
    """Protocol for document and query embedding providers."""

    async def embed_documents(
        self,
        texts: list[str],
        titles: list[str] | None = None,
    ) -> list[list[float]]: ...

    async def embed_query(self, text: str) -> list[float]: ...


def _validate_vectors(vectors: object, expected_count: int) -> list[list[float]]:
    if not isinstance(vectors, list) or len(vectors) != expected_count:
        raise EmbeddingProviderError(
            "embedding_invalid_response",
            "Embedding provider returned unexpected vector count.",
        )
    cleaned: list[list[float]] = []
    expected_dim: int | None = None
    for vec in vectors:
        if not isinstance(vec, list) or not vec:
            raise EmbeddingProviderError(
                "embedding_invalid_response",
                "Embedding provider returned an empty or malformed vector.",
            )
        floats = [float(x) for x in vec]
        if expected_dim is None:
            expected_dim = len(floats)
        elif len(floats) != expected_dim:
            raise EmbeddingProviderError(
                "embedding_dimension_inconsistent",
                "Embedding provider returned inconsistent vector dimensions in one batch.",
            )
        cleaned.append(floats)
    return cleaned


class GoogleGeminiEmbeddingClient:
    """Async Google Gemini embedding API client (default: gemini-embedding-001)."""

    def __init__(
        self,
        *,
        api_key: str,
        model: str,
        base_url: str = "",
        timeout_seconds: float = 20.0,
    ) -> None:
        self.api_key = api_key.strip()
        self.model = model.strip()
        self.base_url = base_url.strip().rstrip("/") or DEFAULT_GOOGLE_BASE_URL
        self.timeout_seconds = timeout_seconds

    @property
    def _model_resource(self) -> str:
        return self.model if self.model.startswith("models/") else f"models/{self.model}"

    async def _post(self, endpoint: str, payload: dict) -> dict:
        url = f"{self.base_url}/{self._model_resource}:{endpoint}"
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": self.api_key,
        }
        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                response = await client.post(url, headers=headers, json=payload)
        except httpx.HTTPError as exc:
            raise EmbeddingProviderError(
                "embedding_network_error",
                f"Google embedding request failed: {exc}",
            ) from exc

        if response.status_code >= 400:
            logger.warning(
                "Google embedding API error: status=%s model=%s",
                response.status_code,
                self.model,
            )
            raise EmbeddingProviderError(
                "embedding_api_error",
                f"Google embedding API returned HTTP {response.status_code}.",
            )
        try:
            return response.json()
        except ValueError as exc:
            raise EmbeddingProviderError(
                "embedding_invalid_response",
                "Google embedding API returned invalid JSON.",
            ) from exc

    async def embed_documents(
        self,
        texts: list[str],
        titles: list[str] | None = None,
    ) -> list[list[float]]:
        if not texts:
            return []
        requests_payload = []
        for idx, text in enumerate(texts):
            item: dict = {
                "model": self._model_resource,
                "taskType": "RETRIEVAL_DOCUMENT",
                "content": {"parts": [{"text": text}]},
            }
            if titles and idx < len(titles) and titles[idx]:
                item["title"] = titles[idx]
            requests_payload.append(item)

        data = await self._post("batchEmbedContents", {"requests": requests_payload})
        raw_embeddings = data.get("embeddings")
        if not isinstance(raw_embeddings, list):
            raise EmbeddingProviderError(
                "embedding_invalid_response",
                "Google batchEmbedContents response missing 'embeddings'.",
            )
        vectors = [
            entry.get("values") if isinstance(entry, dict) else None
            for entry in raw_embeddings
        ]
        return _validate_vectors(vectors, len(texts))

    async def embed_query(self, text: str) -> list[float]:
        payload = {
            "model": self._model_resource,
            "taskType": "RETRIEVAL_QUERY",
            "content": {"parts": [{"text": text}]},
        }
        data = await self._post("embedContent", payload)
        emb = data.get("embedding")
        values = emb.get("values") if isinstance(emb, dict) else None
        return _validate_vectors([values], 1)[0]


class OpenAICompatibleEmbeddingClient:
    """Async OpenAI-compatible /embeddings client using EMBEDDING_BASE_URL."""

    def __init__(
        self,
        *,
        api_key: str,
        model: str,
        base_url: str,
        timeout_seconds: float = 20.0,
    ) -> None:
        self.api_key = api_key.strip()
        self.model = model.strip()
        self.base_url = base_url.strip().rstrip("/")
        self.timeout_seconds = timeout_seconds

    async def _embed(self, inputs: list[str]) -> list[list[float]]:
        if not inputs:
            return []
        url = f"{self.base_url}/embeddings"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
        }
        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                response = await client.post(
                    url,
                    headers=headers,
                    json={"model": self.model, "input": inputs},
                )
        except httpx.HTTPError as exc:
            raise EmbeddingProviderError(
                "embedding_network_error",
                f"Embedding request failed: {exc}",
            ) from exc

        if response.status_code >= 400:
            logger.warning(
                "OpenAI-compatible embedding API error: status=%s model=%s",
                response.status_code,
                self.model,
            )
            raise EmbeddingProviderError(
                "embedding_api_error",
                f"Embedding API returned HTTP {response.status_code}.",
            )
        try:
            data = response.json()
        except ValueError as exc:
            raise EmbeddingProviderError(
                "embedding_invalid_response",
                "Embedding API returned invalid JSON.",
            ) from exc

        items = data.get("data")
        if not isinstance(items, list):
            raise EmbeddingProviderError(
                "embedding_invalid_response",
                "Embedding API response missing 'data'.",
            )
        sorted_items = sorted(
            (item for item in items if isinstance(item, dict)),
            key=lambda x: int(x.get("index", 0)),
        )
        vectors = [item.get("embedding") for item in sorted_items]
        return _validate_vectors(vectors, len(inputs))

    async def embed_documents(
        self,
        texts: list[str],
        titles: list[str] | None = None,
    ) -> list[list[float]]:
        return await self._embed(texts)

    async def embed_query(self, text: str) -> list[float]:
        return (await self._embed([text]))[0]


def build_embedding_client(
    cfg: Settings,
    *,
    task: Literal["query", "document"] = "query",
) -> EmbeddingClient:
    """Validate embedding configuration and construct the configured provider client."""
    if not cfg.rag_enable_semantic_retrieval and task == "query":
        raise EmbeddingProviderError(
            "semantic_retrieval_disabled",
            "Semantic retrieval is disabled by RAG_ENABLE_SEMANTIC_RETRIEVAL=false.",
        )
    if not cfg.enable_external_embeddings:
        raise EmbeddingProviderError(
            "external_embeddings_disabled",
            "External embeddings are disabled (ENABLE_EXTERNAL_EMBEDDINGS=false).",
        )
    if not cfg.embedding_api_key.strip():
        raise EmbeddingProviderError(
            "embedding_api_key_missing",
            "EMBEDDING_API_KEY is missing.",
        )
    if not cfg.embedding_model.strip():
        raise EmbeddingProviderError(
            "embedding_model_missing",
            "EMBEDDING_MODEL is missing.",
        )

    if cfg.embedding_provider == "google":
        return GoogleGeminiEmbeddingClient(
            api_key=cfg.embedding_api_key,
            model=cfg.embedding_model,
            base_url=cfg.embedding_base_url,
        )

    if cfg.embedding_provider == "openai_compatible":
        if not cfg.embedding_base_url.strip():
            raise EmbeddingProviderError(
                "embedding_base_url_missing",
                "EMBEDDING_BASE_URL is required when EMBEDDING_PROVIDER=openai_compatible.",
            )
        return OpenAICompatibleEmbeddingClient(
            api_key=cfg.embedding_api_key,
            model=cfg.embedding_model,
            base_url=cfg.embedding_base_url,
        )

    raise EmbeddingProviderError(
        "embedding_provider_unsupported",
        f"Unsupported embedding provider: {cfg.embedding_provider}",
    )
