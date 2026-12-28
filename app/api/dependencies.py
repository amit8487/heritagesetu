import hmac
from typing import Annotated, Any, Literal

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.config import settings
from app.core.security import TokenError, decode_access_token
from app.database import get_session
from app.models import Artisan, Consumer

bearer_scheme = HTTPBearer(auto_error=False)


class AdminIdentity(BaseModel):
    """Verified admin principal derived from signed JWT claims."""

    email: str
    role: Literal["admin"] = "admin"


class GuidePrincipal(BaseModel):
    """Caller identity used to bind and isolate guide conversation history."""

    owner_key: str
    role: Literal["consumer", "seller", "admin", "anonymous"]


def _unauthorized(detail: str = "Not authenticated.") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def _decode_bearer_claims(
    credentials: HTTPAuthorizationCredentials | None,
) -> dict[str, Any]:
    if (
        credentials is None
        or credentials.scheme.lower() != "bearer"
        or not credentials.credentials
    ):
        raise _unauthorized("Missing authentication token.")
    try:
        return decode_access_token(credentials.credentials)
    except TokenError as exc:
        raise _unauthorized("Invalid or expired authentication token.") from exc


def _parse_subject_id(claims: dict[str, Any]) -> int:
    try:
        return int(claims["sub"])
    except (TypeError, ValueError) as exc:
        raise _unauthorized("Invalid token subject.") from exc


async def get_current_consumer(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Consumer:
    """Resolve and return the authenticated Consumer from the bearer JWT."""
    claims = _decode_bearer_claims(credentials)
    if claims["role"] != "consumer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Consumer role required.",
        )

    consumer_id = _parse_subject_id(claims)
    consumer = await session.get(Consumer, consumer_id)
    if consumer is None:
        raise _unauthorized("Authenticated consumer no longer exists.")
    return consumer


async def get_current_artisan(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Artisan:
    """Resolve and return the authenticated Artisan seller from the bearer JWT."""
    claims = _decode_bearer_claims(credentials)
    if claims["role"] not in ("seller", "artisan"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Seller role required.",
        )

    artisan_id = _parse_subject_id(claims)
    artisan = await session.get(Artisan, artisan_id)
    if artisan is None:
        raise _unauthorized("Authenticated seller no longer exists.")
    return artisan


async def require_admin(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> AdminIdentity:
    """Verify and return the controlled demo admin identity from the bearer JWT."""
    claims = _decode_bearer_claims(credentials)
    if claims["role"] != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin role required.",
        )

    sub_email = claims["sub"].strip().lower()
    expected_email = settings.demo_admin_email.strip().lower()
    if not hmac.compare_digest(sub_email, expected_email):
        raise _unauthorized("Invalid admin token subject.")
    return AdminIdentity(email=settings.demo_admin_email)


async def get_optional_guide_principal(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> GuidePrincipal:
    """Resolve authenticated principal when Bearer token is present, else anonymous."""
    if credentials is None:
        return GuidePrincipal(owner_key="anonymous", role="anonymous")

    claims = _decode_bearer_claims(credentials)
    role = claims["role"]
    if role == "consumer":
        consumer_id = _parse_subject_id(claims)
        consumer = await session.get(Consumer, consumer_id)
        if consumer is None:
            raise _unauthorized("Authenticated consumer no longer exists.")
        return GuidePrincipal(owner_key=f"consumer:{consumer.consumer_id}", role="consumer")

    if role in ("seller", "artisan"):
        artisan_id = _parse_subject_id(claims)
        artisan = await session.get(Artisan, artisan_id)
        if artisan is None:
            raise _unauthorized("Authenticated seller no longer exists.")
        return GuidePrincipal(owner_key=f"seller:{artisan.artisan_id}", role="seller")

    if role == "admin":
        sub_email = claims["sub"].strip().lower()
        expected_email = settings.demo_admin_email.strip().lower()
        if not hmac.compare_digest(sub_email, expected_email):
            raise _unauthorized("Invalid admin token subject.")
        return GuidePrincipal(owner_key=f"admin:{expected_email}", role="admin")

    raise _unauthorized("Unsupported token role.")


# Compatibility aliases matching Phase 2 prompt naming
get_db_session = get_session
get_current_admin = require_admin
