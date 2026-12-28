from fastapi import APIRouter

from .router import auth, consumer, endpoint, guide

master_router = APIRouter()
master_router.include_router(endpoint.router)
master_router.include_router(auth.router)
master_router.include_router(consumer.router)
master_router.include_router(guide.router)
