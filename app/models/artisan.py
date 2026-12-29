from datetime import datetime
from enum import Enum
from typing import TYPE_CHECKING
import uuid

from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from app.models.product_offer import ProductOffer


class SellerVerificationStatus(str, Enum):
    """Verification states for an artisan seller account."""

    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class Artisan(SQLModel, table=True):
    """Artisan seller account and verification metadata."""

    __tablename__ = "artisans"

    artisan_id: int | None = Field(default=None, primary_key=True)
    public_id: str = Field(
        default_factory=lambda: str(uuid.uuid4()),
        unique=True,
        index=True,
        max_length=36,
    )
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(unique=True, index=True, max_length=255)
    password_hash: str
    district: str = Field(index=True, max_length=120)
    craft: str = Field(index=True, max_length=120)
    personal_story: str = Field(default="")
    credential_summary: str = Field(default="")
    profile_image_url: str | None = Field(default=None, max_length=500)
    verification_status: SellerVerificationStatus = Field(
        default=SellerVerificationStatus.PENDING,
        index=True,
    )
    reviewed_at: datetime | None = Field(default=None)
    reviewer_id: str | None = Field(default=None, max_length=255)
    review_reason: str | None = Field(default=None)

    offers: list["ProductOffer"] = Relationship(back_populates="artisan")
