import io
import os
from urllib.parse import urlparse

from fastapi import HTTPException, status
import segno
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.config import settings
from app.models.artisan import Artisan, SellerVerificationStatus
from app.models.craft_design import CraftDesign
from app.models.product_offer import ProductOffer
from app.schemas.provenance import (
    AvailabilityStatus,
    ProvenanceRecordResponse,
    format_evidence_label,
)

DEFAULT_LOCAL_PUBLIC_BASE_URL = "http://localhost:5173"
DEPLOYED_ENV_NAMES = frozenset({"production", "prod", "staging", "demo", "public"})


def _validate_http_origin(raw_url: str) -> str:
    cleaned = raw_url.strip().rstrip("/")
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Configured PUBLIC_BASE_URL is invalid.",
        )
    return cleaned


def _get_runtime_env() -> str:
    configured = (
        os.getenv("APP_ENV", "")
        or os.getenv("ENVIRONMENT", "")
        or getattr(settings, "environment", "")
        or getattr(settings, "app_env", "")
    )
    return configured.strip().lower() or "development"


def resolve_public_base_url() -> str:
    """Resolve the trusted public base URL for QR links (no request Host trust)."""
    if "PUBLIC_BASE_URL" in os.environ:
        configured = os.environ["PUBLIC_BASE_URL"].strip()
    else:
        configured = getattr(settings, "public_base_url", "").strip()
    if configured:
        return _validate_http_origin(configured)

    if _get_runtime_env() in DEPLOYED_ENV_NAMES:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="PUBLIC_BASE_URL must be configured for deployed QR generation.",
        )

    return DEFAULT_LOCAL_PUBLIC_BASE_URL


def build_provenance_url(
    public_id: str,
    *,
    base_url: str | None = None,
) -> str:
    """Build the canonical verification URL encoded inside an offer's QR code."""
    origin = (
        _validate_http_origin(base_url)
        if base_url is not None and base_url.strip()
        else resolve_public_base_url()
    )
    return f"{origin}/verify/{public_id}"


def generate_qr_png(target_url: str, *, scale: int = 6) -> bytes:
    """Render a PNG QR code for the given URL."""
    buffer = io.BytesIO()
    segno.make(target_url).save(buffer, kind="png", scale=scale, border=2)
    return buffer.getvalue()


def _resolve_availability(
    seller_status: SellerVerificationStatus,
    stock: int,
    *,
    is_listed: bool = True,
) -> tuple[bool, AvailabilityStatus, str]:
    if seller_status == SellerVerificationStatus.REJECTED:
        return (
            False,
            "revoked_seller_rejected",
            "Seller verification has been rejected or revoked; this offer is not currently purchasable. Any product evidence status reflects historical synthetic demo review only.",
        )
    if seller_status == SellerVerificationStatus.PENDING:
        return (
            False,
            "unavailable_seller_pending",
            "Seller verification is pending; this offer is not currently purchasable. Product evidence status reflects synthetic demo review only.",
        )
    if not is_listed:
        return (
            False,
            "unavailable_delisted",
            "This offer is currently delisted by the seller and is not purchasable. Historical synthetic demo provenance remains preserved.",
        )
    if stock <= 0:
        return (
            False,
            "out_of_stock",
            "Seller is approved, but this offer is currently out of stock.",
        )
    return (
        True,
        "available",
        "Offer listed by an approved demo seller; synthetic demo provenance does not certify authenticity.",
    )


async def get_provenance_or_404(
    session: AsyncSession,
    public_id: str,
) -> ProvenanceRecordResponse:
    """Fetch public provenance details by public_provenance_id or raise 404."""
    cleaned_id = public_id.strip()
    if not cleaned_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Provenance record not found.",
        )

    stmt = (
        select(ProductOffer, Artisan, CraftDesign)
        .join(Artisan, ProductOffer.artisan_id == Artisan.artisan_id)
        .join(CraftDesign, ProductOffer.design_id == CraftDesign.design_id)
        .where(ProductOffer.public_provenance_id == cleaned_id)
    )
    row = (await session.exec(stmt)).first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Provenance record not found.",
        )

    offer, artisan, design = row
    offer_is_listed = bool(getattr(offer, "is_listed", True))
    summary = (offer.evidence_summary or "").strip() or "Not yet reviewed"
    is_purchasable, availability_status, status_notice = _resolve_availability(
        artisan.verification_status,
        offer.stock,
        is_listed=offer_is_listed,
    )
    return ProvenanceRecordResponse(
        offer_id=offer.offer_id,
        public_provenance_id=offer.public_provenance_id,
        artisan_name=artisan.name,
        craft_name=design.craft_name,
        district=design.district or artisan.district,
        title=offer.title,
        material=offer.material,
        price_inr=offer.price_inr,
        seller_status=artisan.verification_status,
        product_evidence_status=offer.product_evidence_status,
        evidence_label=format_evidence_label(offer.product_evidence_status),
        evidence_summary=summary,
        is_listed=offer_is_listed,
        is_purchasable=is_purchasable,
        availability_status=availability_status,
        status_notice=status_notice,
        reviewed_at=offer.reviewed_at,
        is_demo=True,
    )


async def get_provenance_qr_png(
    session: AsyncSession,
    public_id: str,
    *,
    base_url: str | None = None,
) -> bytes:
    """Verify the provenance record exists and return its PNG QR bytes."""
    record = await get_provenance_or_404(session, public_id)
    target_url = build_provenance_url(
        record.public_provenance_id,
        base_url=base_url,
    )
    return generate_qr_png(target_url)
