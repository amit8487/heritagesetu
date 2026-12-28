from typing import Annotated
from uuid import UUID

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
from app.services import admin_service

router = APIRouter(tags=["Admin"])


@router.get("/admin/sellers/pending", response_model=list[AdminSellerSummary])
async def list_pending_sellers_route(
    _admin: Annotated[AdminIdentity, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[AdminSellerSummary]:
    """List all sellers awaiting admin verification."""
    return await admin_service.list_pending_sellers(session)


@router.get("/admin/sellers/{seller_public_id}", response_model=AdminSellerDetail)
async def get_admin_seller_detail_route(
    seller_public_id: UUID,
    _admin: Annotated[AdminIdentity, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminSellerDetail:
    """Inspect a single seller's verification record by UUID4 public_id."""
    return await admin_service.get_seller_detail_or_404(session, seller_public_id)


@router.patch(
    "/admin/sellers/{seller_public_id}/verify",
    response_model=AdminSellerVerifyResponse,
)
async def verify_seller_route(
    seller_public_id: UUID,
    payload: AdminSellerVerifyRequest,
    admin: Annotated[AdminIdentity, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminSellerVerifyResponse:
    """Approve or reject a seller account without auto-verifying product offers."""
    return await admin_service.verify_seller(session, admin, seller_public_id, payload)


@router.patch(
    "/admin/offers/{offer_id}/verify",
    response_model=AdminOfferVerifyResponse,
)
async def verify_offer_route(
    offer_id: int,
    payload: AdminOfferVerifyRequest,
    admin: Annotated[AdminIdentity, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminOfferVerifyResponse:
    """Review or reject an individual offer's synthetic demo evidence."""
    return await admin_service.verify_offer(session, admin, offer_id, payload)
