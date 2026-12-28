from functools import lru_cache
from typing import Literal

from dotenv import load_dotenv
from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

load_dotenv()


class Settings(BaseSettings):
    """Application settings loaded from environment variables and .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = "sqlite+aiosqlite:///./heritagesetu.db"
    jwt_secret_key: str = "dev-only-insecure-secret-change-me"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60

    demo_admin_email: str = "admin@heritagesetu.demo"
    demo_admin_password: str = "demo-admin-password"

    # Generation (Adaption + Qwen)
    adaption_enabled: bool = False
    enable_external_llm: bool = False
    adaption_api_key: str = ""
    adaption_model: str = "qwen4-35b-a3b"

    # Semantic embeddings (independent of Adaption generation)
    enable_external_embeddings: bool = False
    embedding_provider: Literal["google", "openai_compatible"] = "google"
    embedding_model: str = "gemini-embedding-001"
    embedding_api_key: str = ""
    embedding_base_url: str = ""

    # ChromaDB & RAG tuning
    chroma_persist_dir: str = "./rag_index"
    chroma_collection: str = "heritagesetu_culture"
    rag_top_k: int = Field(default=4, ge=1, le=20)
    rag_chunk_size: int = Field(default=450, ge=100, le=4000)
    rag_chunk_overlap: int = Field(default=60, ge=0, le=1000)
    rag_memory_max_turns: int = Field(default=8, ge=1, le=50)
    rag_min_similarity: float = Field(default=0.35, ge=0.0, le=1.0)
    rag_enable_semantic_retrieval: bool = True

    @model_validator(mode="after")
    def _validate_rag_ranges(self) -> "Settings":
        if self.rag_chunk_overlap >= self.rag_chunk_size:
            raise ValueError("RAG_CHUNK_OVERLAP must be strictly smaller than RAG_CHUNK_SIZE.")
        return self

    def is_llm_ready(self) -> bool:
        """Return True only when Adaption generation is enabled and keyed."""
        return (
            self.adaption_enabled
            and self.enable_external_llm
            and bool(self.adaption_api_key.strip())
        )

    def is_embedding_ready(self) -> bool:
        """Return True only when external embeddings are enabled and configured."""
        if not (self.rag_enable_semantic_retrieval and self.enable_external_embeddings):
            return False
        if not self.embedding_api_key.strip():
            return False
        if self.embedding_provider == "openai_compatible" and not self.embedding_base_url.strip():
            return False
        return True


@lru_cache
def get_settings() -> Settings:
    """Return the cached application settings instance."""
    return Settings()


settings = get_settings()
