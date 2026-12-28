from __future__ import annotations

from typing import TYPE_CHECKING

from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from app.models.order import Order


class Consumer(SQLModel, table=True):
    """Registered buyer account."""

    __tablename__ = "consumers"

    consumer_id: int | None = Field(default=None, primary_key=True)
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(unique=True, index=True, max_length=255)
    password_hash: str

    orders: list["Order"] = Relationship(back_populates="consumer")
