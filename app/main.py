from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from scalar_fastapi import get_scalar_api_reference

from .api.master_router import master_router
from .core.config import Settings, settings
from .database import close_db, init_db


def create_app(app_settings: Settings | None = None) -> FastAPI:
    """Build and configure the FastAPI application instance."""
    active_settings = app_settings or settings

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        """Validate deployment security, initialize tables on startup, and dispose on shutdown."""
        active_settings.validate_runtime_security()
        await init_db()
        try:
            yield
        finally:
            await close_db()

    application = FastAPI(
        title="HeritageSetu API",
        lifespan=lifespan,
    )

    upload_root = Path(active_settings.upload_dir).resolve()
    (upload_root / "avatars").mkdir(parents=True, exist_ok=True)
    (upload_root / "offers").mkdir(parents=True, exist_ok=True)
    application.state.upload_dir = upload_root
    application.mount(
        "/uploads",
        StaticFiles(directory=str(upload_root)),
        name="uploads",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=active_settings.cors_allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Accept"],
    )

    application.include_router(master_router)

    @application.get("/scalar", include_in_schema=False)
    def get_scalar_docs():
        return get_scalar_api_reference(
            openapi_url=application.openapi_url,
            title="scalar API",
        )

    return application


app = create_app()
