from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import JSON, Column
from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from app.models.product_offer import ProductOffer


class CraftDesign(SQLModel, table=True):
    """Canonical ODOP heritage craft design catalog entry."""

    __tablename__ = "craft_designs"

    design_id: int | None = Field(default=None, primary_key=True)
    craft_name: str = Field(index=True, max_length=150)
    district: str = Field(index=True, max_length=120)
    description: str
    cultural_story: str
    source_references: list[dict[str, str]] = Field(
        default_factory=list,
        sa_column=Column(JSON, nullable=False),
    )

    offers: list["ProductOffer"] = Relationship(back_populates="design")
