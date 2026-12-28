from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.dependencies import get_session
from app.schemas.auth import (
    ArtisanPublic,
    ConsumerPublic,
    ConsumerRegisterRequest,
    LoginRequest,
    SellerRegisterRequest,
    TokenResponse,
)
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register/consumer",
    response_model=ConsumerPublic,
    status_code=status.HTTP_201_CREATED,
)
async def register_consumer_route(
    payload: ConsumerRegisterRequest,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ConsumerPublic:
    """Register a new consumer account."""
    consumer = await auth_service.register_consumer(session, payload)
    return ConsumerPublic.model_validate(consumer)


@router.post(
    "/register/seller",
    response_model=ArtisanPublic,
    status_code=status.HTTP_201_CREATED,
)
async def register_seller_route(
    payload: SellerRegisterRequest,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ArtisanPublic:
    """Register a new artisan seller account with pending verification."""
    artisan = await auth_service.register_seller(session, payload)
    return ArtisanPublic.model_validate(artisan)


@router.post("/login", response_model=TokenResponse)
async def login_route(
    payload: LoginRequest,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> TokenResponse:
    """Authenticate a consumer, seller, or demo admin and issue a JWT."""
    return await auth_service.authenticate_user(session, payload)
