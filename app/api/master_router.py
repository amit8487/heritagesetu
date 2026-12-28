from fastapi import APIRouter
from .router import endpoint

master_router = APIRouter()
master_router.include_router(endpoint.router)