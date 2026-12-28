"""Authenticated seller self-service routes."""

from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.dependencies import get_current_artisan, get_session
from app.models.artisan import Artisan
from app.schemas.seller import (
    SellerOfferCreate,
    SellerOfferResponse,
    SellerOfferUpdate,
    SellerOrdersResponse,
    SellerProfileResponse,
    SellerProfileUpdate,
)
from app.services.seller_service import (
    build_seller_profile_response,
    create_seller_offer,
    list_seller_orders,
    update_seller_offer,
    update_seller_profile,
)

router = APIRouter(tags=["Seller"])


@router.get("/seller/me", response_model=SellerProfileResponse)
async def get_seller_me(
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
) -> SellerProfileResponse:
    """Return the authenticated seller's profile and verification status."""
    return build_seller_profile_response(artisan)


@router.patch("/seller/me", response_model=SellerProfileResponse)
async def patch_seller_me(
    payload: SellerProfileUpdate,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerProfileResponse:
    """Update allowed profile fields for the authenticated seller."""
    return await update_seller_profile(session, artisan, payload)


@router.post(
    "/seller/offers",
    response_model=SellerOfferResponse,
    status_code=status.HTTP_201_CREATED,
)
async def post_seller_offer(
    payload: SellerOfferCreate,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerOfferResponse:
    """Publish a new product offer (approved sellers only; evidence starts pending)."""
    return await create_seller_offer(session, artisan, payload)


@router.patch("/seller/offers/{offer_id}", response_model=SellerOfferResponse)
async def patch_seller_offer(
    offer_id: int,
    payload: SellerOfferUpdate,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerOfferResponse:
    """Update an existing offer owned by the authenticated seller."""
    return await update_seller_offer(session, artisan, offer_id, payload)


@router.get("/seller/orders", response_model=SellerOrdersResponse)
async def get_seller_orders(
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerOrdersResponse:
    """List order items for the authenticated seller without consumer PII."""
    return await list_seller_orders(session, artisan)
