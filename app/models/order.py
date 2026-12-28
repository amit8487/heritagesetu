from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import TYPE_CHECKING

from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from app.models.consumer import Consumer
    from app.models.product_offer import ProductOffer


def utc_now() -> datetime:
    """Return the current timezone-aware UTC datetime."""
    return datetime.now(timezone.utc)


class OrderStatus(str, Enum):
    """Order lifecycle states for the demo."""

    PLACED = "placed"
    CANCELLED = "cancelled"


class Order(SQLModel, table=True):
    """Consumer purchase order."""

    __tablename__ = "orders"

    order_id: int | None = Field(default=None, primary_key=True)
    consumer_id: int = Field(foreign_key="consumers.consumer_id", index=True)
    total_inr: int = Field(ge=0)
    created_at: datetime = Field(default_factory=utc_now)
    status: OrderStatus = Field(default=OrderStatus.PLACED, index=True)

    consumer: "Consumer" = Relationship(back_populates="orders")
    items: list["OrderItem"] = Relationship(back_populates="order")


class OrderItem(SQLModel, table=True):
    """Line item belonging to a consumer order with unit price snapshot."""

    __tablename__ = "order_items"

    item_id: int | None = Field(default=None, primary_key=True)
    order_id: int = Field(foreign_key="orders.order_id", index=True)
    offer_id: int = Field(foreign_key="product_offers.offer_id", index=True)
    quantity: int = Field(gt=0)
    unit_price_inr: int = Field(ge=0)

    order: "Order" = Relationship(back_populates="items")
    offer: "ProductOffer" = Relationship(back_populates="order_items")
