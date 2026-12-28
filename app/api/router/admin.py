"""Admin verification routes for sellers and product offer evidence."""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.dependencies import AdminIdentity, get_session, require_admin
from app.schemas.admin import (
    AdminOfferVerifyRequest,
    AdminOfferVerifyResponse,
    AdminSellerDetail,
    AdminSellerSummary,
    AdminSellerVerifyRequest,
    AdminSellerVerifyResponse,
)
from app.services.admin_service import (
    get_seller_detail_or_404,
    list_pending_sellers,
    verify_offer,
    verify_seller,
)

router = APIRouter(tags=["Admin"])


@router.get("/admin/sellers/pending", response_model=list[AdminSellerSummary])
async def get_pending_sellers(
    _admin: Annotated[AdminIdentity, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[AdminSellerSummary]:
    """List all sellers currently pending admin verification."""
    return await list_pending_sellers(session)


@router.get("/admin/sellers/{artisan_id}", response_model=AdminSellerDetail)
async def get_admin_seller_detail(
    artisan_id: int,
    _admin: Annotated[AdminIdentity, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminSellerDetail:
    """Inspect a single seller's verification record."""
    return await get_seller_detail_or_404(session, artisan_id)


@router.patch(
    "/admin/sellers/{artisan_id}/verify",
    response_model=AdminSellerVerifyResponse,
)
async def patch_verify_seller(
    artisan_id: int,
    payload: AdminSellerVerifyRequest,
    admin: Annotated[AdminIdentity, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminSellerVerifyResponse:
    """Approve or reject a seller account (does not auto-verify offers)."""
    return await verify_seller(session, admin, artisan_id, payload)


@router.patch(
    "/admin/offers/{offer_id}/verify",
    response_model=AdminOfferVerifyResponse,
)
async def patch_verify_offer(
    offer_id: int,
    payload: AdminOfferVerifyRequest,
    admin: Annotated[AdminIdentity, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminOfferVerifyResponse:
    """Review or reject an individual product offer's synthetic demo evidence."""
    return await verify_offer(session, admin, offer_id, payload)
