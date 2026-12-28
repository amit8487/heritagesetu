"""Pydantic schemas for admin seller/offer verification endpoints."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.artisan import SellerVerificationStatus


def _validate_reason(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("Review reason cannot be blank")
    return cleaned


class AdminSellerSummary(BaseModel):
    """Seller summary returned in pending verification queues."""

    artisan_id: int
    name: str
    district: str
    craft: str
    personal_story: str = ""
    credential_summary: str = ""
    verification_status: SellerVerificationStatus


class AdminSellerDetail(AdminSellerSummary):
    """Detailed seller view for admin review (never exposes password_hash)."""

    email: str
    reviewed_at: datetime | None = None
    reviewer_id: str | None = None
    review_reason: str | None = None


class AdminSellerVerifyRequest(BaseModel):
    """Payload for PATCH /admin/sellers/{id}/verify."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["approved", "rejected"]
    reason: str = Field(min_length=1, max_length=1000)

    @field_validator("reason")
    @classmethod
    def validate_reason(cls, value: str) -> str:
        return _validate_reason(value)


class AdminSellerVerifyResponse(BaseModel):
    """Outcome of an admin seller verification decision."""

    artisan_id: int
    verification_status: Literal["approved", "rejected"]
    reviewed_at: datetime
    reviewer_id: str
    review_reason: str


class AdminOfferVerifyRequest(BaseModel):
    """Payload for PATCH /admin/offers/{id}/verify."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["reviewed", "rejected"]
    reason: str = Field(min_length=1, max_length=1000)

    @field_validator("reason")
    @classmethod
    def validate_reason(cls, value: str) -> str:
        return _validate_reason(value)


class AdminOfferVerifyResponse(BaseModel):
    """Outcome of an admin offer evidence review decision."""

    offer_id: int
    artisan_id: int
    product_evidence_status: Literal["reviewed", "rejected"]
    evidence_label: Literal["demo-reviewed", "rejected"]
    reviewed_at: datetime
    reviewer_id: str
    review_reason: str
    is_demo: bool = True
