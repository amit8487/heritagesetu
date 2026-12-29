from datetime import datetime
from enum import Enum
from typing import TYPE_CHECKING

from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from app.models.artisan import Artisan
    from app.models.craft_design import CraftDesign
    from app.models.order import OrderItem
    from app.models.product_offer_image import ProductOfferImage


class ProductEvidenceStatus(str, Enum):
    """Evidence review states for an individual product offer."""

    PENDING = "pending"
    REVIEWED = "reviewed"
    REJECTED = "rejected"


class ProductOffer(SQLModel, table=True):
    """Artisan-specific offer for a craft design with independent evidence status."""

    __tablename__ = "product_offers"

    offer_id: int | None = Field(default=None, primary_key=True)
    artisan_id: int = Field(foreign_key="artisans.artisan_id", index=True)
    design_id: int = Field(foreign_key="craft_designs.design_id", index=True)
    title: str = Field(max_length=200)
    material: str = Field(max_length=120)
    price_inr: int = Field(gt=0)
    stock: int = Field(ge=0)
    image_url: str | None = Field(default=None, max_length=500)
    is_listed: bool = Field(default=True, index=True)
    evidence_summary: str = Field(default="Not yet reviewed")
    product_evidence_status: ProductEvidenceStatus = Field(
        default=ProductEvidenceStatus.PENDING,
        index=True,
    )
    public_provenance_id: str = Field(unique=True, index=True, max_length=100)
    reviewed_at: datetime | None = Field(default=None)
    reviewer_id: str | None = Field(default=None, max_length=255)
    review_reason: str | None = Field(default=None)

    artisan: "Artisan" = Relationship(back_populates="offers")
    design: "CraftDesign" = Relationship(back_populates="offers")
    order_items: list["OrderItem"] = Relationship(back_populates="offer")
    images: list["ProductOfferImage"] = Relationship(back_populates="offer")
