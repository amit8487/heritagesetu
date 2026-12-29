from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.artisan import SellerVerificationStatus
from app.models.product_offer import ProductEvidenceStatus


def _validate_non_blank_reason(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("Review reason cannot be blank.")
    return cleaned


class AdminSellerSummary(BaseModel):
    """Pending-queue seller summary without password credentials or internal ID."""

    model_config = ConfigDict(from_attributes=True)

    public_id: UUID
    name: str
    district: str
    craft: str
    personal_story: str = ""
    credential_summary: str = ""
    verification_status: SellerVerificationStatus


class AdminSellerDetail(AdminSellerSummary):
    """Detailed seller verification record for admin review."""

    email: str
    reviewed_at: datetime | None = None
    reviewer_id: str | None = None
    review_reason: str | None = None


class AdminPendingOfferItem(BaseModel):
    """Pending product offer item for the admin review queue (no credentials)."""

    offer_id: int
    artisan_public_id: UUID
    artisan_name: str
    design_id: int
    craft_name: str
    district: str
    title: str
    material: str
    price_inr: int
    stock: int
    image_url: str | None = None
    evidence_summary: str
    seller_verification_status: SellerVerificationStatus
    product_evidence_status: ProductEvidenceStatus
    evidence_label: str
    public_provenance_id: str


class AdminPendingOffersResponse(BaseModel):
    """Paginated queue of offers awaiting product evidence review."""

    total: int
    limit: int
    offset: int
    items: list[AdminPendingOfferItem]


class AdminOfferDetail(AdminPendingOfferItem):
    """Detailed product offer record for authorized admin inspection."""

    reviewed_at: datetime | None = None
    reviewer_id: str | None = None
    review_reason: str | None = None
    is_demo: bool = True


class AdminSellerVerifyRequest(BaseModel):
    """Request body for PATCH /admin/sellers/{artisan_id}/verify."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["approved", "rejected"]
    reason: str = Field(min_length=1, max_length=1000)

    @field_validator("reason")
    @classmethod
    def _validate_reason(cls, value: str) -> str:
        return _validate_non_blank_reason(value)


class AdminSellerVerifyResponse(BaseModel):
    """Result of an admin seller verification decision."""

    public_id: UUID
    verification_status: Literal["approved", "rejected"]
    reviewed_at: datetime
    reviewer_id: str
    review_reason: str


class AdminOfferVerifyRequest(BaseModel):
    """Request body for PATCH /admin/offers/{offer_id}/verify."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["reviewed", "rejected"]
    reason: str = Field(min_length=1, max_length=1000)

    @field_validator("reason")
    @classmethod
    def _validate_reason(cls, value: str) -> str:
        return _validate_non_blank_reason(value)


class AdminOfferVerifyResponse(BaseModel):
    """Result of an admin offer evidence review decision."""

    offer_id: int
    artisan_public_id: UUID
    product_evidence_status: Literal["reviewed", "rejected"]
    evidence_label: str
    reviewed_at: datetime
    reviewer_id: str
    review_reason: str
    is_demo: bool = True


class AdminPendingDesignItem(BaseModel):
    """Pending seller-submitted craft design for admin review."""

    design_id: int
    design_name: str
    craft_name: str
    district: str
    description: str
    submitted_by_artisan_public_id: UUID
    artisan_name: str
    review_status: Literal["pending", "approved", "rejected"]
    offer_count: int = 0
    sample_offer_id: int | None = None
    sample_offer_title: str | None = None
    reviewed_at: datetime | None = None
    review_reason: str | None = None


class AdminPendingDesignsResponse(BaseModel):
    """Paginated queue of seller-submitted craft designs awaiting review."""

    total: int
    limit: int
    offset: int
    items: list[AdminPendingDesignItem]


class AdminDesignVerifyRequest(BaseModel):
    """Request body for PATCH /admin/designs/{design_id}/verify."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["approved", "rejected"]
    reason: str = Field(min_length=1, max_length=1000)

    @field_validator("reason")
    @classmethod
    def _validate_reason(cls, value: str) -> str:
        return _validate_non_blank_reason(value)


class AdminDesignVerifyResponse(BaseModel):
    """Result of an admin craft design review decision."""

    design_id: int
    design_name: str
    review_status: Literal["approved", "rejected"]
    reviewed_at: datetime
    reviewer_id: str
    review_reason: str
