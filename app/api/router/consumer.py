from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.dependencies import get_current_consumer, get_session
from app.models import Consumer
from app.schemas.catalog import (
    ArtisanPublicProfile,
    CraftDesignDetail,
    CraftDesignSummary,
    DesignOffersResponse,
    OfferDetail,
)
from app.schemas.order import OrderCreateRequest, OrderResponse
from app.services import consumer_service, order_service

router = APIRouter(tags=["Consumer Catalog & Orders"])


@router.get("/designs", response_model=list[CraftDesignSummary])
async def list_designs_route(
    session: Annotated[AsyncSession, Depends(get_session)],
    district: str | None = Query(default=None),
    craft: str | None = Query(default=None),
) -> list[CraftDesignSummary]:
    """Browse craft designs with optional district and craft filters."""
    return await consumer_service.list_designs(session, district=district, craft=craft)


@router.get("/designs/{design_id}", response_model=CraftDesignDetail)
async def get_design_detail_route(
    design_id: int,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> CraftDesignDetail:
    """Get full cultural story and source references for a craft design."""
    return await consumer_service.get_design_detail(session, design_id)


@router.get("/designs/{design_id}/offers", response_model=DesignOffersResponse)
async def list_design_offers_route(
    design_id: int,
    session: Annotated[AsyncSession, Depends(get_session)],
    min_price_inr: int | None = Query(default=None, ge=0),
    max_price_inr: int | None = Query(default=None, ge=0),
) -> DesignOffersResponse:
    """List approved sellers' offers for a design with optional SQL price filtering."""
    return await consumer_service.list_design_offers(
        session,
        design_id,
        min_price_inr=min_price_inr,
        max_price_inr=max_price_inr,
    )


@router.get("/offers/{offer_id}", response_model=OfferDetail)
async def get_offer_detail_route(
    offer_id: int,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> OfferDetail:
    """Get a single public product offer from an approved seller."""
    return await consumer_service.get_public_offer_detail(session, offer_id)


@router.get("/artisans/{artisan_public_id}", response_model=ArtisanPublicProfile)
async def get_artisan_profile_route(
    artisan_public_id: UUID,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ArtisanPublicProfile:
    """Get public artisan profile by UUID4 without private contact or internal IDs."""
    return await consumer_service.get_artisan_public_profile(session, artisan_public_id)


@router.post(
    "/orders",
    response_model=OrderResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_order_route(
    payload: OrderCreateRequest,
    consumer: Annotated[Consumer, Depends(get_current_consumer)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> OrderResponse:
    """Place a new consumer order with server-derived pricing and atomic stock decrement."""
    return await order_service.create_order(session, consumer, payload)


@router.get("/orders/me", response_model=list[OrderResponse])
async def list_my_orders_route(
    consumer: Annotated[Consumer, Depends(get_current_consumer)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[OrderResponse]:
    """List orders placed by the authenticated consumer."""
    return await order_service.list_consumer_orders(session, consumer)


@router.get("/orders/{order_id}", response_model=OrderResponse)
async def get_order_route(
    order_id: int,
    consumer: Annotated[Consumer, Depends(get_current_consumer)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> OrderResponse:
    """Retrieve a single order owned by the authenticated consumer."""
    return await order_service.get_consumer_order(session, consumer, order_id)
