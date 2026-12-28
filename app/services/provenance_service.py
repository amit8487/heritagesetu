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


def resolve_public_base_url(request_base_url: str | None = None) -> str:
    """Resolve the base URL for QR links from PUBLIC_BASE_URL or request origin."""
    configured = os.getenv("PUBLIC_BASE_URL", "").strip().rstrip("/")
    if configured:
        return configured
    if request_base_url and request_base_url.strip():
        return request_base_url.strip().rstrip("/")
    return DEFAULT_PUBLIC_BASE_URL


def build_provenance_url(
    public_id: str,
    *,
    base_url: str | None = None,
    request_base_url: str | None = None,
) -> str:
    """Build the full verification URL encoded inside an offer's QR code."""
    origin = (
        base_url.strip().rstrip("/")
        if base_url and base_url.strip()
        else resolve_public_base_url(request_base_url)
    )
    return f"{origin}/verify/{public_id}"


def generate_qr_png(target_url: str, *, scale: int = 6) -> bytes:
    """Render a PNG QR code for the given URL."""
    buffer = io.BytesIO()
    segno.make(target_url).save(buffer, kind="png", scale=scale, border=2)
    return buffer.getvalue()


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
    request_base_url: str | None = None,
) -> bytes:
    """Verify the provenance record exists and return its PNG QR bytes."""
    record = await get_provenance_or_404(session, public_id)
    target_url = build_provenance_url(
        record.public_provenance_id,
        base_url=base_url,
        request_base_url=request_base_url,
    )
    return generate_qr_png(target_url)
