import hmac

from fastapi import HTTPException, status
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.config import settings
from app.core.security import create_access_token, hash_password, verify_password
from app.models import Artisan, Consumer, SellerVerificationStatus
from app.schemas.auth import (
    ConsumerRegisterRequest,
    LoginRequest,
    SellerRegisterRequest,
    TokenResponse,
    TokenRole,
)


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _normalize_login_role(role: str) -> TokenRole:
    if role == "artisan":
        return "seller"
    if role in ("consumer", "seller", "admin"):
        return role
    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        detail="Unsupported role.",
    )


async def register_consumer(
    session: AsyncSession,
    payload: ConsumerRegisterRequest,
) -> Consumer:
    """Register a consumer account, rejecting duplicate consumer emails."""
    email = _normalize_email(payload.email)
    existing = (
        await session.exec(select(Consumer).where(Consumer.email == email))
    ).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A consumer account with this email already exists.",
        )

    consumer = Consumer(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
    )
    session.add(consumer)
    await session.flush()
    await session.refresh(consumer)
    return consumer


async def register_seller(
    session: AsyncSession,
    payload: SellerRegisterRequest,
) -> Artisan:
    """Register an artisan seller with pending verification enforced server-side."""
    email = _normalize_email(payload.email)
    existing = (
        await session.exec(select(Artisan).where(Artisan.email == email))
    ).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A seller account with this email already exists.",
        )

    artisan = Artisan(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        district=payload.district.strip(),
        craft=payload.craft.strip(),
        personal_story=payload.personal_story.strip(),
        credential_summary=payload.credential_summary.strip(),
        verification_status=SellerVerificationStatus.PENDING,
    )
    session.add(artisan)
    await session.flush()
    await session.refresh(artisan)
    return artisan


async def authenticate_user(
    session: AsyncSession,
    payload: LoginRequest,
) -> TokenResponse:
    """Verify credentials for the requested role and issue a signed JWT."""
    email = _normalize_email(payload.email)
    role = _normalize_login_role(payload.role)

    if role == "admin":
        expected_email = _normalize_email(settings.demo_admin_email)
        expected_password = settings.demo_admin_password
        email_ok = hmac.compare_digest(email, expected_email)
        password_ok = bool(expected_password) and hmac.compare_digest(
            payload.password, expected_password
        )
        if not (email_ok and password_ok):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials.",
            )
        token = create_access_token(subject=settings.demo_admin_email, role="admin")
        return TokenResponse(access_token=token, role="admin")

    if role == "consumer":
        consumer = (
            await session.exec(select(Consumer).where(Consumer.email == email))
        ).first()
        if consumer is None or not verify_password(payload.password, consumer.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials.",
            )
        token = create_access_token(subject=str(consumer.consumer_id), role="consumer")
        return TokenResponse(access_token=token, role="consumer")

    artisan = (
        await session.exec(select(Artisan).where(Artisan.email == email))
    ).first()
    if artisan is None or not verify_password(payload.password, artisan.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials.",
        )
    token = create_access_token(subject=str(artisan.artisan_id), role="seller")
    return TokenResponse(access_token=token, role="seller")
