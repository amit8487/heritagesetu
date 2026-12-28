"""Pydantic schemas for public provenance verification and QR endpoints."""

from datetime import datetime

from pydantic import BaseModel

from app.models.artisan import SellerVerificationStatus
from app.models.product_offer import ProductEvidenceStatus


def format_evidence_label(status: ProductEvidenceStatus) -> str:
    """Map persisted product evidence status to the UI display label."""
    if status == ProductEvidenceStatus.REVIEWED:
        return "demo-reviewed"
    return status.value


class ProvenanceRecordResponse(BaseModel):
    """Public provenance payload returned by GET /verify/{public_id}."""

    offer_id: int
    public_provenance_id: str
    artisan_name: str
    craft_name: str
    district: str | None = None
    title: str | None = None
    material: str | None = None
    price_inr: int | None = None
    seller_status: SellerVerificationStatus
    product_evidence_status: ProductEvidenceStatus
    evidence_label: str
    evidence_summary: str
    reviewed_at: datetime | None = None
    is_demo: bool = True
    disclaimer: str = (
        "Demo provenance record only; QR alone does not certify authenticity."
    )
