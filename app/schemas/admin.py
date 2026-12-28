from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.artisan import SellerVerificationStatus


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
