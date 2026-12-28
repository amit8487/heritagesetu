"""Business logic for public offer provenance lookup and Segno QR generation."""

import io
import os

from fastapi import HTTPException, status
import segno
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.models.artisan import Artisan
from app.models.craft_design import CraftDesign
from app.models.product_offer import ProductOffer
from app.schemas.provenance import ProvenanceRecordResponse, format_evidence_label

DEFAULT_PUBLIC_BASE_URL = "http://localhost:8000"


def get_public_base_url() -> str:
    """Return the configured public base URL for QR target links."""
    return (
        os.getenv("PUBLIC_BASE_URL", DEFAULT_PUBLIC_BASE_URL).strip().rstrip("/")
        or DEFAULT_PUBLIC_BASE_URL
    )


def build_provenance_url(public_id: str, base_url: str | None = None) -> str:
    """Build the canonical verification URL encoded inside an offer's QR code."""
    resolved_base = (
        base_url if base_url is not None else get_public_base_url()
    ).strip().rstrip("/")
    return f"{resolved_base}/verify/{public_id}"


def generate_qr_png(target_url: str, *, scale: int = 6) -> bytes:
    """Render a PNG QR code for the given provenance URL using Segno."""
    buffer = io.BytesIO()
    qr = segno.make(target_url)
    qr.save(buffer, kind="png", scale=scale)
    return buffer.getvalue()


async def get_provenance_or_404(
    session: AsyncSession,
    public_id: str,
) -> ProvenanceRecordResponse:
    """Return a public provenance record by public_provenance_id or raise 404."""
    cleaned_id = public_id.strip()
    if not cleaned_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Provenance record not found.",
        )

    statement = (
        select(ProductOffer, Artisan, CraftDesign)
        .join(Artisan, ProductOffer.artisan_id == Artisan.artisan_id)
        .join(CraftDesign, ProductOffer.design_id == CraftDesign.design_id)
        .where(ProductOffer.public_provenance_id == cleaned_id)
    )
    result = await session.exec(statement)
    record = result.first()
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Provenance record not found.",
        )

    offer, artisan, design = record
    summary = (offer.evidence_summary or "").strip() or "Not yet reviewed"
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
        reviewed_at=offer.reviewed_at,
        is_demo=True,
    )


async def get_provenance_qr_png(
    session: AsyncSession,
    public_id: str,
    *,
    base_url: str | None = None,
) -> bytes:
    """Validate that the provenance record exists and return its PNG QR code bytes."""
    record = await get_provenance_or_404(session, public_id)
    target_url = build_provenance_url(record.public_provenance_id, base_url=base_url)
    return generate_qr_png(target_url)
