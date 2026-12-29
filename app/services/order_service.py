from fastapi import HTTPException, status
from sqlalchemy import update
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.models import (
    Artisan,
    Consumer,
    CraftDesign,
    Order,
    OrderItem,
    OrderStatus,
    ProductOffer,
    SellerVerificationStatus,
)
from app.schemas.order import OrderCreateRequest, OrderItemResponse, OrderResponse


def _aggregate_requested_items(payload: OrderCreateRequest) -> dict[int, int]:
    """Combine duplicate offer IDs while preserving insertion order."""
    quantities: dict[int, int] = {}
    for item in payload.items:
        quantities[item.offer_id] = quantities.get(item.offer_id, 0) + item.quantity
    return quantities


async def _build_order_response(
    session: AsyncSession,
    order: Order,
) -> OrderResponse:
    stmt = (
        select(OrderItem, Artisan.public_id)
        .join(ProductOffer, OrderItem.offer_id == ProductOffer.offer_id)
        .join(Artisan, ProductOffer.artisan_id == Artisan.artisan_id)
        .where(OrderItem.order_id == order.order_id)
        .order_by(OrderItem.item_id)
    )
    rows = (await session.exec(stmt)).all()
    items = [
        OrderItemResponse(
            item_id=item.item_id,
            offer_id=item.offer_id,
            artisan_public_id=artisan_public_id,
            quantity=item.quantity,
            unit_price_inr=item.unit_price_inr,
        )
        for item, artisan_public_id in rows
    ]
    return OrderResponse(
        order_id=order.order_id,
        status=order.status,
        total_inr=order.total_inr,
        created_at=order.created_at,
        items=items,
    )


async def create_order(
    session: AsyncSession,
    consumer: Consumer,
    payload: OrderCreateRequest,
) -> OrderResponse:
    """Place a transactional order, deriving prices and decrementing stock in SQL."""
    requested = _aggregate_requested_items(payload)
    resolved_lines: list[tuple[ProductOffer, int]] = []
    total_inr = 0

    for offer_id, quantity in requested.items():
        row = (
            await session.exec(
                select(ProductOffer, Artisan, CraftDesign)
                .join(Artisan, ProductOffer.artisan_id == Artisan.artisan_id)
                .join(CraftDesign, ProductOffer.design_id == CraftDesign.design_id)
                .where(ProductOffer.offer_id == offer_id)
            )
        ).first()

        if row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Offer {offer_id} not found.",
            )

        offer, artisan, design = row
        if (
            artisan.verification_status != SellerVerificationStatus.APPROVED
            or not getattr(offer, "is_listed", True)
            or getattr(design, "review_status", "approved") != "approved"
        ):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Offer {offer_id} is not publicly available.",
            )

        # Atomic conditional stock decrement prevents negative stock under concurrency.
        stock_update = await session.exec(
            update(ProductOffer)
            .where(
                ProductOffer.offer_id == offer_id,
                ProductOffer.stock >= quantity,
            )
            .values(stock=ProductOffer.stock - quantity)
        )
        if stock_update.rowcount != 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Insufficient stock for offer {offer_id}.",
            )

        total_inr += offer.price_inr * quantity
        resolved_lines.append((offer, quantity))

    order = Order(
        consumer_id=consumer.consumer_id,
        total_inr=total_inr,
        status=OrderStatus.PLACED,
    )
    session.add(order)
    await session.flush()

    for offer, quantity in resolved_lines:
        session.add(
            OrderItem(
                order_id=order.order_id,
                offer_id=offer.offer_id,
                quantity=quantity,
                unit_price_inr=offer.price_inr,
            )
        )

    await session.flush()
    await session.refresh(order)
    return await _build_order_response(session, order)


async def list_consumer_orders(
    session: AsyncSession,
    consumer: Consumer,
) -> list[OrderResponse]:
    """List orders belonging exclusively to the authenticated consumer."""
    orders = (
        await session.exec(
            select(Order)
            .where(Order.consumer_id == consumer.consumer_id)
            .order_by(Order.created_at.desc(), Order.order_id.desc())
        )
    ).all()
    return [await _build_order_response(session, order) for order in orders]


async def get_consumer_order(
    session: AsyncSession,
    consumer: Consumer,
    order_id: int,
) -> OrderResponse:
    """Fetch a single order, rejecting access if owned by another consumer."""
    order = await session.get(Order, order_id)
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found.",
        )
    if order.consumer_id != consumer.consumer_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this order.",
        )
    return await _build_order_response(session, order)
