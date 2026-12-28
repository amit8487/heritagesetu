from fastapi import FastAPI
from scalar_fastapi import get_scalar_api_reference
from .api.master_router import master_router

app = FastAPI(
    #lifespan= lifespan_handler
)

app.include_router(master_router)

@app.get("/scalar", include_in_schema = False)
def get_scalar_docs():
    return get_scalar_api_reference(
        openapi_url=app.openapi_url,
        title="scalar API",
    )