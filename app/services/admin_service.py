from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.dependencies import AdminIdentity
from app.models.artisan import Artisan, SellerVerificationStatus
from app.models.craft_design import CraftDesign
from app.models.product_offer import ProductEvidenceStatus, ProductOffer
from app.schemas.admin import (
    AdminDesignVerifyRequest,
    AdminDesignVerifyResponse,
    AdminOfferDetail,
    AdminOfferVerifyRequest,
    AdminOfferVerifyResponse,
    AdminPendingDesignItem,
    AdminPendingDesignsResponse,
    AdminPendingOfferItem,
    AdminPendingOffersResponse,
    AdminSellerDetail,
    AdminSellerSummary,
    AdminSellerVerifyRequest,
    AdminSellerVerifyResponse,
)
from app.schemas.provenance import format_evidence_label


def _safe_evidence_summary(value: str | None) -> str:
    return (value or "").strip() or "Not yet reviewed"


def _build_admin_offer_item(
    offer: ProductOffer,
    artisan: Artisan,
    design: CraftDesign,
) -> AdminPendingOfferItem:
    return AdminPendingOfferItem(
        offer_id=offer.offer_id,
        artisan_public_id=artisan.public_id,
        artisan_name=artisan.name,
        design_id=design.design_id,
        craft_name=design.craft_name,
        district=design.district or artisan.district,
        title=offer.title,
        material=offer.material,
        price_inr=offer.price_inr,
        stock=offer.stock,
        image_url=offer.image_url,
        evidence_summary=_safe_evidence_summary(offer.evidence_summary),
        seller_verification_status=artisan.verification_status,
        product_evidence_status=offer.product_evidence_status,
        evidence_label=format_evidence_label(offer.product_evidence_status),
        public_provenance_id=offer.public_provenance_id,
    )


async def list_pending_sellers(session: AsyncSession) -> list[AdminSellerSummary]:
    """Return sellers awaiting admin verification ordered oldest-first."""
    stmt = (
        select(Artisan)
        .where(Artisan.verification_status == SellerVerificationStatus.PENDING)
        .order_by(Artisan.artisan_id.asc())
    )
    artisans = (await session.exec(stmt)).all()
    return [AdminSellerSummary.model_validate(artisan) for artisan in artisans]


async def _get_artisan_by_public_id_or_404(
    session: AsyncSession,
    seller_public_id: UUID,
) -> Artisan:
    artisan = (
        await session.exec(
            select(Artisan).where(Artisan.public_id == str(seller_public_id))
        )
    ).first()
    if artisan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Seller not found.",
        )
    return artisan


async def get_seller_detail_or_404(
    session: AsyncSession,
    seller_public_id: UUID,
) -> AdminSellerDetail:
    """Fetch a seller's verification record by UUID4 public_id or raise 404."""
    artisan = await _get_artisan_by_public_id_or_404(session, seller_public_id)
    return AdminSellerDetail.model_validate(artisan)


async def list_pending_offers(
    session: AsyncSession,
    *,
    limit: int = 20,
    offset: int = 0,
) -> AdminPendingOffersResponse:
    """Return paginated offers currently awaiting product evidence review."""
    total_stmt = (
        select(func.count())
        .select_from(ProductOffer)
        .where(ProductOffer.product_evidence_status == ProductEvidenceStatus.PENDING)
    )
    total = int((await session.exec(total_stmt)).one())

    stmt = (
        select(ProductOffer, Artisan, CraftDesign)
        .join(Artisan, ProductOffer.artisan_id == Artisan.artisan_id)
        .join(CraftDesign, ProductOffer.design_id == CraftDesign.design_id)
        .where(ProductOffer.product_evidence_status == ProductEvidenceStatus.PENDING)
        .order_by(ProductOffer.offer_id.asc())
        .offset(offset)
        .limit(limit)
    )
    rows = (await session.exec(stmt)).all()
    items = [_build_admin_offer_item(offer, artisan, design) for offer, artisan, design in rows]
    return AdminPendingOffersResponse(
        total=total,
        limit=limit,
        offset=offset,
        items=items,
    )


async def get_offer_detail_or_404(
    session: AsyncSession,
    offer_id: int,
) -> AdminOfferDetail:
    """Fetch a product offer's admin review detail or raise 404."""
    stmt = (
        select(ProductOffer, Artisan, CraftDesign)
        .join(Artisan, ProductOffer.artisan_id == Artisan.artisan_id)
        .join(CraftDesign, ProductOffer.design_id == CraftDesign.design_id)
        .where(ProductOffer.offer_id == offer_id)
    )
    row = (await session.exec(stmt)).first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Offer not found.",
        )

    offer, artisan, design = row
    base = _build_admin_offer_item(offer, artisan, design)
    return AdminOfferDetail(
        **base.model_dump(),
        reviewed_at=offer.reviewed_at,
        reviewer_id=offer.reviewer_id,
        review_reason=offer.review_reason,
        is_demo=True,
    )


async def verify_seller(
    session: AsyncSession,
    admin: AdminIdentity,
    seller_public_id: UUID,
    payload: AdminSellerVerifyRequest,
) -> AdminSellerVerifyResponse:
    """Approve or reject a seller account without modifying product offers."""
    artisan = await _get_artisan_by_public_id_or_404(session, seller_public_id)

    artisan.verification_status = SellerVerificationStatus(payload.status)
    artisan.reviewed_at = datetime.now(timezone.utc)
    artisan.reviewer_id = admin.email
    artisan.review_reason = payload.reason

    session.add(artisan)
    await session.flush()
    await session.refresh(artisan)

    return AdminSellerVerifyResponse(
        public_id=artisan.public_id,
        verification_status=payload.status,
        reviewed_at=artisan.reviewed_at,
        reviewer_id=artisan.reviewer_id,
        review_reason=artisan.review_reason,
    )


async def verify_offer(
    session: AsyncSession,
    admin: AdminIdentity,
    offer_id: int,
    payload: AdminOfferVerifyRequest,
) -> AdminOfferVerifyResponse:
    """Record a synthetic demo evidence review decision for a product offer."""
    offer = await session.get(ProductOffer, offer_id)
    if offer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Offer not found.",
        )
    artisan = await session.get(Artisan, offer.artisan_id)
    if artisan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Seller not found for offer.",
        )

    offer.product_evidence_status = ProductEvidenceStatus(payload.status)
    offer.reviewed_at = datetime.now(timezone.utc)
    artisan_public_id = artisan.public_id
    offer.reviewer_id = admin.email
    offer.review_reason = payload.reason

    session.add(offer)
    await session.flush()
    await session.refresh(offer)

    return AdminOfferVerifyResponse(
        offer_id=offer.offer_id,
        artisan_public_id=artisan_public_id,
        product_evidence_status=payload.status,
        evidence_label=format_evidence_label(offer.product_evidence_status),
        reviewed_at=offer.reviewed_at,
        reviewer_id=offer.reviewer_id,
        review_reason=offer.review_reason,
        is_demo=True,
    )


def _build_admin_design_item(
    design: CraftDesign,
    artisan: Artisan | None,
    offers: list[ProductOffer],
) -> AdminPendingDesignItem:
    sample_offer = offers[0] if offers else None
    submitted_uuid = design.submitted_by_artisan_public_id or (
        artisan.public_id if artisan else ""
    )
    return AdminPendingDesignItem(
        design_id=design.design_id,
        design_name=getattr(design, "title", None) or design.craft_name,
        craft_name=design.craft_name,
        district=design.district,
        description=design.description,
        submitted_by_artisan_public_id=submitted_uuid,
        artisan_name=artisan.name if artisan else "Artisan Workshop",
        review_status=getattr(design, "review_status", "pending"),
        offer_count=len(offers),
        sample_offer_id=sample_offer.offer_id if sample_offer else None,
        sample_offer_title=sample_offer.title if sample_offer else None,
        reviewed_at=getattr(design, "reviewed_at", None),
        review_reason=getattr(design, "review_reason", None),
    )


async def list_pending_designs(
    session: AsyncSession,
    *,
    limit: int = 20,
    offset: int = 0,
) -> AdminPendingDesignsResponse:
    """Return paginated seller-submitted craft designs awaiting admin review."""
    total_stmt = (
        select(func.count())
        .select_from(CraftDesign)
        .where(CraftDesign.review_status == "pending")
    )
    total = int((await session.exec(total_stmt)).one())

    designs_stmt = (
        select(CraftDesign)
        .where(CraftDesign.review_status == "pending")
        .order_by(CraftDesign.design_id.asc())
        .offset(offset)
        .limit(limit)
    )
    designs = (await session.exec(designs_stmt)).all()
    if not designs:
        return AdminPendingDesignsResponse(total=total, limit=limit, offset=offset, items=[])

    artisan_uuids = list(
        {
            d.submitted_by_artisan_public_id
            for d in designs
            if d.submitted_by_artisan_public_id
        }
    )
    artisans_by_uuid: dict[str, Artisan] = {}
    if artisan_uuids:
        artisan_rows = (
            await session.exec(
                select(Artisan).where(Artisan.public_id.in_(artisan_uuids))
            )
        ).all()
        artisans_by_uuid = {str(a.public_id): a for a in artisan_rows}

    design_ids = [d.design_id for d in designs if d.design_id is not None]
    offers_by_design: dict[int, list[ProductOffer]] = {}
    if design_ids:
        offer_rows = (
            await session.exec(
                select(ProductOffer)
                .where(ProductOffer.design_id.in_(design_ids))
                .order_by(ProductOffer.offer_id.asc())
            )
        ).all()
        for off in offer_rows:
            offers_by_design.setdefault(off.design_id, []).append(off)

    items = [
        _build_admin_design_item(
            design,
            artisans_by_uuid.get(design.submitted_by_artisan_public_id or ""),
            offers_by_design.get(design.design_id, []),
        )
        for design in designs
    ]
    return AdminPendingDesignsResponse(
        total=total,
        limit=limit,
        offset=offset,
        items=items,
    )


async def get_design_detail_or_404(
    session: AsyncSession,
    design_id: int,
) -> AdminPendingDesignItem:
    """Fetch a craft design's admin review detail or raise 404."""
    design = await session.get(CraftDesign, design_id)
    if design is None or not getattr(design, "submitted_by_artisan_public_id", None):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Submitted design not found.",
        )
    artisan = (
        await session.exec(
            select(Artisan).where(
                Artisan.public_id == design.submitted_by_artisan_public_id
            )
        )
    ).first()
    offers = (
        await session.exec(
            select(ProductOffer)
            .where(ProductOffer.design_id == design_id)
            .order_by(ProductOffer.offer_id.asc())
        )
    ).all()
    return _build_admin_design_item(design, artisan, offers)


async def verify_design(
    session: AsyncSession,
    admin: AdminIdentity,
    design_id: int,
    payload: AdminDesignVerifyRequest,
) -> AdminDesignVerifyResponse:
    """Approve or reject a seller-submitted craft design without auto-verifying offers."""
    design = await session.get(CraftDesign, design_id)
    if design is None or not getattr(design, "submitted_by_artisan_public_id", None):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Submitted design not found.",
        )

    design.review_status = payload.status
    design.reviewed_at = datetime.now(timezone.utc)
    design.reviewer_id = admin.email
    design.review_reason = payload.reason

    session.add(design)
    await session.flush()
    await session.refresh(design)

    return AdminDesignVerifyResponse(
        design_id=design.design_id,
        design_name=getattr(design, "title", None) or design.craft_name,
        review_status=payload.status,
        reviewed_at=design.reviewed_at,
        reviewer_id=design.reviewer_id,
        review_reason=design.review_reason,
    )
