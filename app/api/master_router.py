from fastapi import APIRouter

from .router import auth, consumer, endpoint

master_router = APIRouter()
master_router.include_router(endpoint.router)
master_router.include_router(auth.router)
master_router.include_router(consumer.router)
