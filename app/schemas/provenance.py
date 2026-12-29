from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.models.artisan import SellerVerificationStatus
from app.models.product_offer import ProductEvidenceStatus

AvailabilityStatus = Literal[
    "available",
    "out_of_stock",
    "unavailable_delisted",
    "unavailable_seller_pending",
    "revoked_seller_rejected",
]


def format_evidence_label(status: ProductEvidenceStatus) -> str:
    """Map stored evidence status to the public UI label."""
    if status == ProductEvidenceStatus.REVIEWED:
        return "demo-reviewed"
    return status.value


class ProvenanceRecordResponse(BaseModel):
    """Public provenance record returned by GET /verify/{public_id}."""

    model_config = ConfigDict(from_attributes=True)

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
    is_listed: bool = True
    is_purchasable: bool
    availability_status: AvailabilityStatus
    status_notice: str
    reviewed_at: datetime | None = None
    is_demo: bool = True
    disclaimer: str = (
        "Demo provenance record only; QR alone does not certify authenticity."
    )
