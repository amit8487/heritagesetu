from fastapi import APIRouter

from .router import admin, auth, consumer, endpoint, guide, provenance, seller

master_router = APIRouter()
master_router.include_router(endpoint.router)
master_router.include_router(auth.router)
master_router.include_router(consumer.router)
master_router.include_router(guide.router)
master_router.include_router(seller.router)
master_router.include_router(admin.router)
master_router.include_router(provenance.router)
