from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.dependencies import get_current_artisan, get_session
from app.models import Artisan
from app.schemas.seller import (
    SellerOfferCreate,
    SellerOfferResponse,
    SellerOfferUpdate,
    SellerOrdersResponse,
    SellerProfileResponse,
    SellerProfileUpdate,
)
from app.services import seller_service

router = APIRouter(tags=["Seller"])


@router.get("/seller/me", response_model=SellerProfileResponse)
async def get_seller_me_route(
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
) -> SellerProfileResponse:
    """Return the authenticated seller's profile and verification status."""
    return seller_service.build_seller_profile_response(artisan)


@router.patch("/seller/me", response_model=SellerProfileResponse)
async def patch_seller_me_route(
    payload: SellerProfileUpdate,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerProfileResponse:
    """Update allowed profile fields for the authenticated seller."""
    return await seller_service.update_seller_profile(session, artisan, payload)


@router.post(
    "/seller/offers",
    response_model=SellerOfferResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_seller_offer_route(
    payload: SellerOfferCreate,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerOfferResponse:
    """Publish a new product offer (approved sellers only; evidence starts pending)."""
    return await seller_service.create_seller_offer(session, artisan, payload)


@router.patch("/seller/offers/{offer_id}", response_model=SellerOfferResponse)
async def update_seller_offer_route(
    offer_id: int,
    payload: SellerOfferUpdate,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerOfferResponse:
    """Update an existing offer owned by the authenticated seller."""
    return await seller_service.update_seller_offer(
        session, artisan, offer_id, payload
    )


@router.get("/seller/orders", response_model=SellerOrdersResponse)
async def list_seller_orders_route(
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerOrdersResponse:
    """List order line items for the authenticated seller without consumer PII."""
    return await seller_service.list_seller_orders(session, artisan)
