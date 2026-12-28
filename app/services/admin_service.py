"""Business logic for admin seller and offer verification workflows."""

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.dependencies import AdminIdentity
from app.models.artisan import Artisan, SellerVerificationStatus
from app.models.product_offer import ProductEvidenceStatus, ProductOffer
from app.schemas.admin import (
    AdminOfferVerifyRequest,
    AdminOfferVerifyResponse,
    AdminSellerDetail,
    AdminSellerSummary,
    AdminSellerVerifyRequest,
    AdminSellerVerifyResponse,
)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def build_admin_seller_summary(artisan: Artisan) -> AdminSellerSummary:
    """Map an Artisan model to a pending-queue summary (no password_hash)."""
    return AdminSellerSummary(
        artisan_id=artisan.artisan_id,
        name=artisan.name,
        district=artisan.district,
        craft=artisan.craft,
        personal_story=artisan.personal_story,
        credential_summary=artisan.credential_summary,
        verification_status=artisan.verification_status,
    )


def build_admin_seller_detail(artisan: Artisan) -> AdminSellerDetail:
    """Map an Artisan model to detailed admin inspection view (no password_hash)."""
    return AdminSellerDetail(
        artisan_id=artisan.artisan_id,
        name=artisan.name,
        email=artisan.email,
        district=artisan.district,
        craft=artisan.craft,
        personal_story=artisan.personal_story,
        credential_summary=artisan.credential_summary,
        verification_status=artisan.verification_status,
        reviewed_at=artisan.reviewed_at,
        reviewer_id=artisan.reviewer_id,
        review_reason=artisan.review_reason,
    )


async def list_pending_sellers(session: AsyncSession) -> list[AdminSellerSummary]:
    """Return all artisan sellers awaiting verification."""
    statement = (
        select(Artisan)
        .where(Artisan.verification_status == SellerVerificationStatus.PENDING)
        .order_by(Artisan.artisan_id.asc())
    )
    result = await session.exec(statement)
    return [build_admin_seller_summary(artisan) for artisan in result.all()]


async def get_seller_detail_or_404(
    session: AsyncSession,
    artisan_id: int,
) -> AdminSellerDetail:
    """Return detailed seller verification info by artisan_id or raise 404."""
    artisan = await session.get(Artisan, artisan_id)
    if artisan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Seller not found.",
        )
    return build_admin_seller_detail(artisan)


async def verify_seller(
    session: AsyncSession,
    admin: AdminIdentity,
    artisan_id: int,
    payload: AdminSellerVerifyRequest,
) -> AdminSellerVerifyResponse:
    """Approve or reject a seller account without modifying product offer statuses."""
    artisan = await session.get(Artisan, artisan_id)
    if artisan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Seller not found.",
        )

    reviewed_at = _utc_now()
    artisan.verification_status = SellerVerificationStatus(payload.status)
    artisan.reviewed_at = reviewed_at
    artisan.reviewer_id = admin.email
    artisan.review_reason = payload.reason

    session.add(artisan)
    await session.commit()
    await session.refresh(artisan)

    return AdminSellerVerifyResponse(
        artisan_id=artisan.artisan_id,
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
    """Mark an individual offer's synthetic demo evidence as reviewed or rejected."""
    offer = await session.get(ProductOffer, offer_id)
    if offer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Offer not found.",
        )

    reviewed_at = _utc_now()
    offer.product_evidence_status = ProductEvidenceStatus(payload.status)
    offer.reviewed_at = reviewed_at
    offer.reviewer_id = admin.email
    offer.review_reason = payload.reason

    session.add(offer)
    await session.commit()
    await session.refresh(offer)

    evidence_label = "demo-reviewed" if payload.status == "reviewed" else "rejected"
    return AdminOfferVerifyResponse(
        offer_id=offer.offer_id,
        artisan_id=offer.artisan_id,
        product_evidence_status=payload.status,
        evidence_label=evidence_label,
        reviewed_at=offer.reviewed_at,
        reviewer_id=offer.reviewer_id,
        review_reason=offer.review_reason,
        is_demo=True,
    )
