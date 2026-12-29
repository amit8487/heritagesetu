from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.dependencies import AdminIdentity, get_session, require_admin
from app.schemas.admin import (
    AdminDesignVerifyRequest,
    AdminDesignVerifyResponse,
    AdminOfferDetail,
    AdminOfferVerifyRequest,
    AdminOfferVerifyResponse,
    AdminPendingDesignItem,
    AdminPendingDesignsResponse,
    AdminPendingOffersResponse,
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


@router.get("/admin/offers/pending", response_model=AdminPendingOffersResponse)
async def list_pending_offers_route(
    _admin: Annotated[AdminIdentity, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> AdminPendingOffersResponse:
    """List paginated offers awaiting product evidence review."""
    return await admin_service.list_pending_offers(
        session, limit=limit, offset=offset
    )


@router.get("/admin/offers/{offer_id}", response_model=AdminOfferDetail)
async def get_admin_offer_detail_route(
    offer_id: int,
    _admin: Annotated[AdminIdentity, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminOfferDetail:
    """Inspect a single product offer's evidence review record."""
    return await admin_service.get_offer_detail_or_404(session, offer_id)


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


@router.get("/admin/designs/pending", response_model=AdminPendingDesignsResponse)
async def list_pending_designs_route(
    _admin: Annotated[AdminIdentity, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> AdminPendingDesignsResponse:
    """List paginated seller-submitted craft designs awaiting admin review."""
    return await admin_service.list_pending_designs(
        session, limit=limit, offset=offset
    )


@router.get("/admin/designs/{design_id}", response_model=AdminPendingDesignItem)
async def get_admin_design_detail_route(
    design_id: int,
    _admin: Annotated[AdminIdentity, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminPendingDesignItem:
    """Inspect a seller-submitted craft design awaiting review."""
    return await admin_service.get_design_detail_or_404(session, design_id)


@router.patch(
    "/admin/designs/{design_id}/verify",
    response_model=AdminDesignVerifyResponse,
)
async def verify_design_route(
    design_id: int,
    payload: AdminDesignVerifyRequest,
    admin: Annotated[AdminIdentity, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminDesignVerifyResponse:
    """Approve or reject a seller-submitted craft design without auto-verifying offers."""
    return await admin_service.verify_design(session, admin, design_id, payload)
