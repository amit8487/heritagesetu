from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.order import OrderStatus


class OrderItemCreate(BaseModel):
    """Requested item and positive quantity for order placement."""

    model_config = ConfigDict(extra="forbid")

    offer_id: int = Field(gt=0)
    quantity: int = Field(gt=0)


class OrderCreateRequest(BaseModel):
    """Authenticated consumer order creation payload."""

    model_config = ConfigDict(extra="forbid")

    items: list[OrderItemCreate] = Field(min_length=1)


class OrderItemResponse(BaseModel):
    """Persisted order item with server-derived unit price and artisan ID."""

    item_id: int
    offer_id: int
    artisan_id: int
    quantity: int
    unit_price_inr: int


class OrderResponse(BaseModel):
    """Order summary and line items."""

    order_id: int
    status: OrderStatus
    total_inr: int
    created_at: datetime
    items: list[OrderItemResponse]
