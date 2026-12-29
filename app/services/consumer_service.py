from uuid import UUID

from fastapi import HTTPException, status
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.models import (
    Artisan,
    CraftDesign,
    ProductOffer,
    ProductOfferImage,
    SellerVerificationStatus,
)
from app.schemas.catalog import (
    ArtisanPublicProfile,
    CraftDesignDetail,
    CraftDesignSummary,
    DesignOffersResponse,
    OfferDetail,
    OfferImageSummary,
    OfferSummary,
    SourceReference,
)


def _provenance_url(public_provenance_id: str) -> str:
    return f"/verify/{public_provenance_id}"


async def list_designs(
    session: AsyncSession,
    district: str | None = None,
    craft: str | None = None,
) -> list[CraftDesignSummary]:
    """List approved craft designs with optional district and craft filters."""
    stmt = (
        select(CraftDesign)
        .where(CraftDesign.review_status == "approved")
        .order_by(CraftDesign.design_id)
    )
    if district:
        stmt = stmt.where(CraftDesign.district.ilike(f"%{district.strip()}%"))
    if craft:
        stmt = stmt.where(CraftDesign.craft_name.ilike(f"%{craft.strip()}%"))

    designs = (await session.exec(stmt)).all()
    return [CraftDesignSummary.model_validate(d) for d in designs]


async def get_design_detail(
    session: AsyncSession,
    design_id: int,
) -> CraftDesignDetail:
    """Return full craft design detail including cultural story and sources."""
    design = await session.get(CraftDesign, design_id)
    if design is None or getattr(design, "review_status", "approved") != "approved":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Craft design not found.",
        )

    return CraftDesignDetail(
        design_id=design.design_id,
        title=getattr(design, "title", None),
        craft_name=design.craft_name,
        district=design.district,
        description=design.description,
        cultural_story=design.cultural_story,
        source_references=[
            SourceReference(**ref) for ref in (design.source_references or [])
        ],
    )


async def list_design_offers(
    session: AsyncSession,
    design_id: int,
    min_price_inr: int | None = None,
    max_price_inr: int | None = None,
) -> DesignOffersResponse:
    """Return public offers from approved sellers for an approved craft design."""
    design = await session.get(CraftDesign, design_id)
    if design is None or getattr(design, "review_status", "approved") != "approved":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Craft design not found.",
        )

    stmt = (
        select(ProductOffer, Artisan)
        .join(Artisan, ProductOffer.artisan_id == Artisan.artisan_id)
        .where(
            ProductOffer.design_id == design_id,
            ProductOffer.is_listed.is_(True),
            Artisan.verification_status == SellerVerificationStatus.APPROVED,
        )
        .order_by(ProductOffer.offer_id)
    )
    if min_price_inr is not None:
        stmt = stmt.where(ProductOffer.price_inr >= min_price_inr)
    if max_price_inr is not None:
        stmt = stmt.where(ProductOffer.price_inr <= max_price_inr)

    rows = (await session.exec(stmt)).all()
    offers = [
        OfferSummary(
            offer_id=offer.offer_id,
            artisan_name=artisan.name,
            price_inr=offer.price_inr,
            seller_status=artisan.verification_status,
            product_evidence_status=offer.product_evidence_status,
            provenance_url=_provenance_url(offer.public_provenance_id),
        )
        for offer, artisan in rows
    ]
    return DesignOffersResponse(
        design_id=design.design_id,
        craft_name=design.craft_name,
        offers=offers,
    )


async def get_public_offer_detail(
    session: AsyncSession,
    offer_id: int,
) -> OfferDetail:
    """Return a single public offer only when listed and its seller is approved."""
    stmt = (
        select(ProductOffer, Artisan, CraftDesign)
        .join(Artisan, ProductOffer.artisan_id == Artisan.artisan_id)
        .join(CraftDesign, ProductOffer.design_id == CraftDesign.design_id)
        .where(
            ProductOffer.offer_id == offer_id,
            ProductOffer.is_listed.is_(True),
            Artisan.verification_status == SellerVerificationStatus.APPROVED,
            CraftDesign.review_status == "approved",
        )
    )
    row = (await session.exec(stmt)).first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Public offer not found.",
        )

    offer, artisan, design = row
    gallery: list[OfferImageSummary] = []
    if isinstance(session, AsyncSession):
        img_stmt = (
            select(ProductOfferImage)
            .where(ProductOfferImage.offer_id == offer.offer_id)
            .order_by(ProductOfferImage.sort_order.asc(), ProductOfferImage.image_id.asc())
        )
        gallery = [
            OfferImageSummary.model_validate(img)
            for img in (await session.exec(img_stmt)).all()
        ]

    return OfferDetail(
        offer_id=offer.offer_id,
        design_id=design.design_id,
        craft_name=design.craft_name,
        artisan_public_id=artisan.public_id,
        artisan_name=artisan.name,
        title=offer.title,
        material=offer.material,
        price_inr=offer.price_inr,
        stock=offer.stock,
        image_url=offer.image_url,
        images=gallery,
        seller_status=artisan.verification_status,
        product_evidence_status=offer.product_evidence_status,
        evidence_summary=offer.evidence_summary,
        provenance_url=_provenance_url(offer.public_provenance_id),
    )


async def get_artisan_public_profile(
    session: AsyncSession,
    artisan_public_id: UUID,
) -> ArtisanPublicProfile:
    """Return an artisan's public profile looked up by immutable UUID4 public_id."""
    artisan = (
        await session.exec(
            select(Artisan).where(Artisan.public_id == str(artisan_public_id))
        )
    ).first()
    if artisan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Artisan not found.",
        )
    return ArtisanPublicProfile.model_validate(artisan)
