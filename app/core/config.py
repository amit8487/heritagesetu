from functools import lru_cache
import json
import secrets
from typing import Literal
from urllib.parse import urlparse

from pydantic import AliasChoices, Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

AppEnvironment = Literal["development", "test", "staging", "production", "demo"]

_LOCAL_DEV_ENVIRONMENTS = frozenset({"development", "test"})
_DEFAULT_DEV_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
_DEFAULT_DEV_ADMIN_EMAIL = "admin@heritagesetu.demo"
_DEFAULT_DEV_ADMIN_PASSWORD = "demo-admin-password"
_INSECURE_SECRET_VALUES = frozenset(
    {
        "dev-only-insecure-secret-change-me",
        "replace-with-random-local-jwt-secret",
        "replace-with-32-plus-char-random-secret",
        "changeme",
        "change-me",
        "secret",
        "default",
        "jwt-secret",
        "your-secret-key",
    }
)
_INSECURE_ADMIN_PASSWORDS = frozenset(
    {
        _DEFAULT_DEV_ADMIN_PASSWORD,
        "replace-with-demo-admin-password",
        "replace-with-strong-admin-password",
        "admin",
        "password",
        "password123",
        "12345678",
        "changeme",
    }
)


def _normalize_environment(raw: str) -> AppEnvironment:
    cleaned = raw.strip().lower()
    aliases = {
        "dev": "development",
        "local": "development",
        "development": "development",
        "test": "test",
        "testing": "test",
        "stage": "staging",
        "staging": "staging",
        "prod": "production",
        "production": "production",
        "demo": "demo",
        "public": "demo",
    }
    normalized = aliases.get(cleaned)
    if normalized is None:
        raise ValueError(
            "Invalid APP_ENV value; expected development, test, staging, production, or demo."
        )
    return normalized  # type: ignore[return-value]


def _validate_origin(origin: str) -> str:
    cleaned = origin.strip().rstrip("/")
    if not cleaned:
        raise ValueError("CORS origin entries cannot be empty.")
    if cleaned == "*" or "*" in cleaned:
        raise ValueError("Wildcard CORS origins are forbidden with credentialed requests.")

    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError(f"Invalid CORS origin URL: {cleaned}")
    if parsed.path not in {"", "/"} or parsed.query or parsed.fragment:
        raise ValueError(f"CORS origin must not include a path, query, or fragment: {cleaned}")
    return cleaned


def _parse_origins(raw: object) -> list[str]:
    if raw is None or raw == "":
        return []
    if isinstance(raw, str):
        text = raw.strip()
        if not text:
            return []
        if text.startswith("["):
            loaded = json.loads(text)
            if not isinstance(loaded, list):
                raise ValueError("CORS_ALLOWED_ORIGINS JSON value must be a list.")
            items = [str(item) for item in loaded]
        else:
            items = [part for part in text.split(",") if part.strip()]
    elif isinstance(raw, (list, tuple, set)):
        items = [str(item) for item in raw]
    else:
        raise ValueError("CORS_ALLOWED_ORIGINS must be a list or comma-separated string.")

    validated = [_validate_origin(item) for item in items]
    # Preserve order while deduplicating
    return list(dict.fromkeys(validated))


class Settings(BaseSettings):
    """Application settings loaded from environment variables and .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    app_env: AppEnvironment = Field(
        default="development",
        validation_alias=AliasChoices("app_env", "APP_ENV", "ENVIRONMENT"),
    )
    enable_public_demo: bool = False
    public_base_url: str = ""
    upload_dir: str = "uploads"

    database_url: str = "sqlite+aiosqlite:///./heritagesetu.db"
    jwt_secret_key: str = ""
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60

    demo_admin_email: str = ""
    demo_admin_password: str = ""

    cors_allowed_origins: list[str] = Field(default_factory=list)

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

    @field_validator("app_env", mode="before")
    @classmethod
    def _validate_app_env(cls, value: object) -> AppEnvironment:
        if not isinstance(value, str):
            raise ValueError("APP_ENV must be a string.")
        return _normalize_environment(value)

    @field_validator("cors_allowed_origins", mode="before")
    @classmethod
    def _validate_cors_origins(cls, value: object) -> list[str]:
        return _parse_origins(value)

    @property
    def environment(self) -> AppEnvironment:
        """Return normalized runtime environment name."""
        return self.app_env

    @property
    def is_deployed(self) -> bool:
        """Return True when running outside local development or test mode."""
        return self.app_env not in _LOCAL_DEV_ENVIRONMENTS

    @model_validator(mode="after")
    def _apply_mode_defaults_and_validate(self) -> "Settings":
        if not self.is_deployed:
            if not self.jwt_secret_key.strip():
                self.jwt_secret_key = secrets.token_urlsafe(48)
            if not self.demo_admin_email.strip():
                self.demo_admin_email = _DEFAULT_DEV_ADMIN_EMAIL
            if not self.demo_admin_password:
                self.demo_admin_password = _DEFAULT_DEV_ADMIN_PASSWORD
            if not self.cors_allowed_origins:
                self.cors_allowed_origins = list(_DEFAULT_DEV_CORS_ORIGINS)
            return self

        self.validate_runtime_security()
        return self

    def validate_runtime_security(self) -> None:
        """Enforce strict secret, admin, public demo, and CORS requirements in deployed modes."""
        if not self.is_deployed:
            return

        secret = self.jwt_secret_key.strip()
        if (
            not secret
            or len(secret) < 32
            or secret.lower() in _INSECURE_SECRET_VALUES
            or len(set(secret)) < 8
        ):
            raise ValueError(
                "Deployed mode requires a non-default JWT_SECRET_KEY with at least 32 random characters."
            )

        admin_email = self.demo_admin_email.strip().lower()
        admin_password = self.demo_admin_password
        if (
            not admin_email
            or "@" not in admin_email
            or admin_email == _DEFAULT_DEV_ADMIN_EMAIL
            or admin_email.endswith(".demo")
        ):
            raise ValueError(
                "Deployed mode requires an explicit non-demo DEMO_ADMIN_EMAIL."
            )

        if (
            not admin_password
            or len(admin_password) < 12
            or admin_password.lower() in _INSECURE_ADMIN_PASSWORDS
        ):
            raise ValueError(
                "Deployed mode requires a strong non-default DEMO_ADMIN_PASSWORD (>= 12 chars)."
            )

        if self.app_env == "demo" and not self.enable_public_demo:
            raise ValueError(
                "Public demo mode requires ENABLE_PUBLIC_DEMO=true explicitly."
            )

        if self.enable_public_demo:
            parsed_public = urlparse(self.public_base_url.strip())
            if parsed_public.scheme not in {"http", "https"} or not parsed_public.netloc:
                raise ValueError(
                    "Public demo mode requires a valid PUBLIC_BASE_URL."
                )

        if not self.cors_allowed_origins:
            raise ValueError(
                "Deployed mode requires explicit CORS_ALLOWED_ORIGINS (no empty or wildcard origins)."
            )


@lru_cache
def get_settings() -> Settings:
    """Return the cached application settings instance."""
    return Settings()


settings = get_settings()
