from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.models.artisan import Artisan, SellerVerificationStatus
from app.models.craft_design import CraftDesign
from app.models.order import Order, OrderItem
from app.models.product_offer import ProductEvidenceStatus, ProductOffer
from app.schemas.provenance import format_evidence_label
from app.schemas.seller import (
    SellerOfferCreate,
    SellerOfferResponse,
    SellerOfferUpdate,
    SellerOrderItemResponse,
    SellerOrdersResponse,
    SellerProfileResponse,
    SellerProfileUpdate,
)


def _normalize_evidence_summary(value: str | None) -> str:
    return (value or "").strip() or "Not yet reviewed"


def build_seller_profile_response(artisan: Artisan) -> SellerProfileResponse:
    """Serialize an Artisan record into a safe seller profile response."""
    return SellerProfileResponse.model_validate(artisan)


def build_seller_offer_response(
    offer: ProductOffer,
    artisan_public_id: str | UUID,
) -> SellerOfferResponse:
    """Serialize a ProductOffer record with provenance display metadata."""
    return SellerOfferResponse(
        offer_id=offer.offer_id,
        artisan_public_id=artisan_public_id,
        design_id=offer.design_id,
        title=offer.title,
        material=offer.material,
        price_inr=offer.price_inr,
        stock=offer.stock,
        image_url=offer.image_url,
        evidence_summary=_normalize_evidence_summary(offer.evidence_summary),
        product_evidence_status=offer.product_evidence_status,
        evidence_label=format_evidence_label(offer.product_evidence_status),
        public_provenance_id=offer.public_provenance_id,
        provenance_url=f"/verify/{offer.public_provenance_id}",
        reviewed_at=offer.reviewed_at,
        review_reason=offer.review_reason,
    )


async def update_seller_profile(
    session: AsyncSession,
    artisan: Artisan,
    payload: SellerProfileUpdate,
) -> SellerProfileResponse:
    """Apply self-editable profile updates within the active request transaction."""
    updates = {
        key: value
        for key, value in payload.model_dump(exclude_unset=True).items()
        if value is not None
    }
    if not updates:
        return build_seller_profile_response(artisan)

    for field_name, value in updates.items():
        setattr(artisan, field_name, value)

    session.add(artisan)
    await session.flush()
    await session.refresh(artisan)
    return build_seller_profile_response(artisan)


async def create_seller_offer(
    session: AsyncSession,
    artisan: Artisan,
    payload: SellerOfferCreate,
) -> SellerOfferResponse:
    """Create a pending-evidence product offer for an approved seller."""
    if artisan.verification_status != SellerVerificationStatus.APPROVED:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only approved sellers may publish public offers.",
        )

    design = await session.get(CraftDesign, payload.design_id)
    if design is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Craft design not found.",
        )

    offer = ProductOffer(
        artisan_id=artisan.artisan_id,
        design_id=payload.design_id,
        title=payload.title,
        material=payload.material,
        price_inr=payload.price_inr,
        stock=payload.stock,
        image_url=payload.image_url,
        evidence_summary=_normalize_evidence_summary(payload.evidence_summary),
        product_evidence_status=ProductEvidenceStatus.PENDING,
        public_provenance_id=f"offer-{uuid4().hex[:12]}",
    )
    session.add(offer)
    await session.flush()
    await session.refresh(offer)
    return build_seller_offer_response(offer, artisan.public_id)


async def update_seller_offer(
    session: AsyncSession,
    artisan: Artisan,
    offer_id: int,
    payload: SellerOfferUpdate,
) -> SellerOfferResponse:
    """Update an existing offer owned by the authenticated seller."""
    offer = await session.get(ProductOffer, offer_id)
    if offer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Offer not found.",
        )
    if offer.artisan_id != artisan.artisan_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not own this offer.",
        )

    updates = {
        key: value
        for key, value in payload.model_dump(exclude_unset=True).items()
        if value is not None
    }
    if not updates:
        return build_seller_offer_response(offer, artisan.public_id)

    for field_name, value in updates.items():
        if field_name == "evidence_summary":
            value = _normalize_evidence_summary(value)
        setattr(offer, field_name, value)

    session.add(offer)
    await session.flush()
    await session.refresh(offer)
    return build_seller_offer_response(offer, artisan.public_id)


async def list_seller_orders(
    session: AsyncSession,
    artisan: Artisan,
) -> SellerOrdersResponse:
    """List order line items for the authenticated seller without consumer PII."""
    stmt = (
        select(OrderItem, Order, ProductOffer)
        .join(Order, OrderItem.order_id == Order.order_id)
        .join(ProductOffer, OrderItem.offer_id == ProductOffer.offer_id)
        .where(ProductOffer.artisan_id == artisan.artisan_id)
        .order_by(Order.created_at.desc(), OrderItem.item_id.desc())
    )
    rows = (await session.exec(stmt)).all()

    items = [
        SellerOrderItemResponse(
            item_id=order_item.item_id,
            order_id=order.order_id,
            offer_id=offer.offer_id,
            offer_title=offer.title,
            quantity=order_item.quantity,
            unit_price_inr=order_item.unit_price_inr,
            line_total_inr=order_item.quantity * order_item.unit_price_inr,
            order_status=order.status,
            created_at=order.created_at,
        )
        for order_item, order, offer in rows
    ]
    return SellerOrdersResponse(artisan_public_id=artisan.public_id, items=items)
