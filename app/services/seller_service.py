from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy import func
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
    SellerOffersListResponse,
    SellerOfferUpdate,
    SellerOrderItemResponse,
    SellerOrdersResponse,
    SellerProfileResponse,
    SellerProfileUpdate,
)

SELLER_REVERIFICATION_FIELDS = frozenset(
    {"name", "district", "craft", "credential_summary"}
)
OFFER_REVERIFICATION_FIELDS = frozenset(
    {"title", "material", "image_url", "evidence_summary"}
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
    """Apply self-editable profile updates; reset verification on material identity/credential edits."""
    updates = {
        key: value
        for key, value in payload.model_dump(exclude_unset=True).items()
        if value is not None
    }
    if not updates:
        return build_seller_profile_response(artisan)

    dirty = False
    requires_reverification = False
    for field_name, value in updates.items():
        if getattr(artisan, field_name) != value:
            setattr(artisan, field_name, value)
            dirty = True
            if field_name in SELLER_REVERIFICATION_FIELDS:
                requires_reverification = True

    if not dirty:
        return build_seller_profile_response(artisan)

    if requires_reverification:
        artisan.verification_status = SellerVerificationStatus.PENDING
        artisan.reviewed_at = None
        artisan.reviewer_id = None
        artisan.review_reason = None

    session.add(artisan)
    await session.flush()
    await session.refresh(artisan)
    return build_seller_profile_response(artisan)


async def list_seller_offers(
    session: AsyncSession,
    artisan: Artisan,
    *,
    limit: int = 20,
    offset: int = 0,
    evidence_status: ProductEvidenceStatus | None = None,
) -> SellerOffersListResponse:
    """Return paginated offers belonging strictly to the authenticated seller."""
    filters = [ProductOffer.artisan_id == artisan.artisan_id]
    if evidence_status is not None:
        filters.append(ProductOffer.product_evidence_status == evidence_status)

    total_stmt = select(func.count()).select_from(ProductOffer).where(*filters)
    total = int((await session.exec(total_stmt)).one())

    items_stmt = (
        select(ProductOffer)
        .where(*filters)
        .order_by(ProductOffer.offer_id.asc())
        .offset(offset)
        .limit(limit)
    )
    offers = (await session.exec(items_stmt)).all()
    return SellerOffersListResponse(
        artisan_public_id=artisan.public_id,
        total=total,
        limit=limit,
        offset=offset,
        items=[build_seller_offer_response(offer, artisan.public_id) for offer in offers],
    )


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
    """Update an owned offer; reset evidence review on proof-bearing changes only."""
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

    dirty = False
    requires_reverification = False
    for field_name, value in updates.items():
        if field_name == "evidence_summary":
            value = _normalize_evidence_summary(value)
        if getattr(offer, field_name) != value:
            setattr(offer, field_name, value)
            dirty = True
            if field_name in OFFER_REVERIFICATION_FIELDS:
                requires_reverification = True

    if not dirty:
        return build_seller_offer_response(offer, artisan.public_id)

    if requires_reverification:
        offer.product_evidence_status = ProductEvidenceStatus.PENDING
        offer.reviewed_at = None
        offer.reviewer_id = None
        offer.review_reason = None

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
