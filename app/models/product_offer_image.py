from datetime import datetime
from typing import TYPE_CHECKING

from sqlmodel import Field, Relationship, SQLModel

from app.models.order import utc_now

if TYPE_CHECKING:
    from app.models.product_offer import ProductOffer


class ProductOfferImage(SQLModel, table=True):
    """Durable multi-photo gallery entry belonging to a product offer."""

    __tablename__ = "product_offer_images"

    image_id: int | None = Field(default=None, primary_key=True)
    offer_id: int = Field(foreign_key="product_offers.offer_id", index=True)
    image_url: str = Field(max_length=500)
    sort_order: int = Field(default=0, ge=0)
    is_cover: bool = Field(default=False, index=True)
    created_at: datetime = Field(default_factory=utc_now)

    offer: "ProductOffer" = Relationship(back_populates="images")
