from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import JSON, Column
from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from app.models.product_offer import ProductOffer


class CraftDesign(SQLModel, table=True):
    """Canonical ODOP heritage craft design catalog entry."""

    __tablename__ = "craft_designs"

    design_id: int | None = Field(default=None, primary_key=True)
    title: str | None = Field(default=None, index=True, max_length=150)
    craft_name: str = Field(index=True, max_length=150)
    district: str = Field(index=True, max_length=120)
    description: str
    cultural_story: str
    source_references: list[dict[str, str]] = Field(
        default_factory=list,
        sa_column=Column(JSON, nullable=False),
    )
    submitted_by_artisan_public_id: str | None = Field(
        default=None, index=True, max_length=36
    )
    review_status: str = Field(default="approved", index=True, max_length=20)
    reviewed_at: datetime | None = Field(default=None)
    reviewer_id: str | None = Field(default=None, max_length=255)
    review_reason: str | None = Field(default=None)

    offers: list["ProductOffer"] = Relationship(back_populates="design")
