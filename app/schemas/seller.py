"""Pydantic schemas for authenticated seller self-service endpoints."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.artisan import SellerVerificationStatus
from app.models.order import OrderStatus
from app.models.product_offer import ProductEvidenceStatus


def _strip_optional_text(value: str | None, *, allow_empty: bool = False) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned and not allow_empty:
        raise ValueError("Field cannot be blank")
    return cleaned


class SellerProfileResponse(BaseModel):
    """Authenticated artisan profile view (never exposes password_hash)."""

    artisan_id: int
    name: str
    email: str
    district: str
    craft: str
    personal_story: str = ""
    credential_summary: str = ""
    verification_status: SellerVerificationStatus
    reviewed_at: datetime | None = None
    review_reason: str | None = None


class SellerProfileUpdate(BaseModel):
    """Allowed self-editable artisan profile fields."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=120)
    district: str | None = Field(default=None, min_length=1, max_length=120)
    craft: str | None = Field(default=None, min_length=1, max_length=120)
    personal_story: str | None = Field(default=None, max_length=2000)
    credential_summary: str | None = Field(default=None, max_length=1000)

    @field_validator("name", "district", "craft")
    @classmethod
    def validate_required_if_present(cls, value: str | None) -> str | None:
        return _strip_optional_text(value, allow_empty=False)

    @field_validator("personal_story", "credential_summary")
    @classmethod
    def validate_optional_story(cls, value: str | None) -> str | None:
        return _strip_optional_text(value, allow_empty=True)


class SellerOfferCreate(BaseModel):
    """Payload for POST /seller/offers."""

    model_config = ConfigDict(extra="forbid")

    design_id: int = Field(gt=0)
    title: str = Field(min_length=1, max_length=200)
    material: str = Field(min_length=1, max_length=120)
    price_inr: int = Field(gt=0, description="Whole integer INR")
    stock: int = Field(ge=0, description="Nonnegative stock count")
    image_url: str | None = Field(default=None, max_length=500)
    evidence_summary: str | None = Field(default=None, max_length=2000)

    @field_validator("title", "material")
    @classmethod
    def validate_non_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned

    @field_validator("image_url", "evidence_summary")
    @classmethod
    def validate_optional_fields(cls, value: str | None) -> str | None:
        return _strip_optional_text(value, allow_empty=True)


class SellerOfferUpdate(BaseModel):
    """Payload for PATCH /seller/offers/{id}."""

    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=200)
    material: str | None = Field(default=None, min_length=1, max_length=120)
    price_inr: int | None = Field(default=None, gt=0)
    stock: int | None = Field(default=None, ge=0)
    image_url: str | None = Field(default=None, max_length=500)
    evidence_summary: str | None = Field(default=None, max_length=2000)

    @field_validator("title", "material")
    @classmethod
    def validate_non_blank_if_present(cls, value: str | None) -> str | None:
        return _strip_optional_text(value, allow_empty=False)

    @field_validator("image_url", "evidence_summary")
    @classmethod
    def validate_optional_fields(cls, value: str | None) -> str | None:
        return _strip_optional_text(value, allow_empty=True)


class SellerOfferResponse(BaseModel):
    """Seller-owned product offer representation."""

    offer_id: int
    artisan_id: int
    design_id: int
    title: str
    material: str
    price_inr: int
    stock: int
    image_url: str | None = None
    evidence_summary: str
    product_evidence_status: ProductEvidenceStatus
    evidence_label: str
    public_provenance_id: str
    provenance_url: str
    reviewed_at: datetime | None = None
    review_reason: str | None = None


class SellerOrderItemResponse(BaseModel):
    """Single order item belonging to the authenticated seller without consumer PII."""

    item_id: int
    order_id: int
    offer_id: int
    offer_title: str
    quantity: int = Field(gt=0)
    unit_price_inr: int = Field(ge=0)
    line_total_inr: int = Field(ge=0)
    order_status: OrderStatus
    created_at: datetime


class SellerOrdersResponse(BaseModel):
    """List of order items scoped to the authenticated seller."""

    artisan_id: int
    items: list[SellerOrderItemResponse]
