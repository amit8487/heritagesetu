from contextlib import asynccontextmanager

from fastapi import FastAPI
from scalar_fastapi import get_scalar_api_reference

from .api.master_router import master_router
from .database import close_db, init_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize shared database tables on startup and dispose engine on shutdown."""
    await init_db()
    try:
        yield
    finally:
        await close_db()


app = FastAPI(
    title="HeritageSetu API",
    lifespan=lifespan,
)

app.include_router(master_router)


@app.get("/scalar", include_in_schema=False)
def get_scalar_docs():
    return get_scalar_api_reference(
        openapi_url=app.openapi_url,
        title="scalar API",
    )
