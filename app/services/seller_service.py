from pathlib import Path
from uuid import UUID, uuid4

import aiofiles
from fastapi import HTTPException, UploadFile, status
from sqlalchemy import func
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.config import settings
from app.models.artisan import Artisan, SellerVerificationStatus
from app.models.craft_design import CraftDesign
from app.models.order import Order, OrderItem
from app.models.product_offer import ProductEvidenceStatus, ProductOffer
from app.models.product_offer_image import ProductOfferImage
from app.schemas.provenance import format_evidence_label
from app.schemas.seller import (
    SellerNewProductCreate,
    SellerNewProductResponse,
    SellerOfferCreate,
    SellerOfferImageResponse,
    SellerOfferImagesReorderRequest,
    SellerOfferResponse,
    SellerOffersListResponse,
    SellerOfferUpdate,
    SellerOrderItemResponse,
    SellerOrdersResponse,
    SellerProfileResponse,
    SellerProfileUpdate,
    SellerSubmittedDesignSummary,
)

SELLER_REVERIFICATION_FIELDS = frozenset(
    {"name", "district", "craft", "credential_summary"}
)
OFFER_REVERIFICATION_FIELDS = frozenset(
    {"title", "material", "image_url", "evidence_summary"}
)
MAX_AVATAR_BYTES = 2 * 1024 * 1024
MAX_OFFER_IMAGE_BYTES = 5 * 1024 * 1024
MAX_OFFER_IMAGES = 6
_ALLOWED_IMAGE_MIME_TYPES = frozenset(
    {"", "application/octet-stream", "image/jpeg", "image/jpg", "image/png", "image/webp"}
)
_AVATAR_URL_PREFIX = "/uploads/avatars/"
_OFFER_URL_PREFIX = "/uploads/offers/"


def _detect_image_extension(data: bytes) -> str | None:
    """Validate JPEG, PNG, or WebP magic bytes and return canonical file extension."""
    if data.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    return None


def _delete_managed_file(url: str | None, url_prefix: str, base_subdir: Path) -> None:
    """Safely remove a managed local upload file without risking path traversal."""
    if not url or not url.startswith(url_prefix):
        return
    rel = url[len(url_prefix) :]
    if not rel or ".." in rel or rel.startswith("/") or "\\" in rel:
        return
    resolved_base = base_subdir.resolve()
    candidate = (resolved_base / rel).resolve()
    try:
        candidate.relative_to(resolved_base)
    except ValueError:
        return
    candidate.unlink(missing_ok=True)


async def _read_validated_image_bytes(
    upload: UploadFile,
    *,
    max_bytes: int,
    size_label: str,
    subject_label: str,
) -> tuple[bytes, str]:
    """Read upload stream cleanly, enforcing size cap and real image magic bytes."""
    declared_type = (upload.content_type or "").split(";", 1)[0].strip().lower()
    if declared_type not in _ALLOWED_IMAGE_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported image format. Upload a JPEG, PNG, or WebP image.",
        )

    chunks: list[bytes] = []
    total_bytes = 0
    while True:
        chunk = await upload.read(64 * 1024)
        if not chunk:
            break
        total_bytes += len(chunk)
        if total_bytes > max_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"{subject_label} exceeds the {size_label} maximum file size.",
            )
        chunks.append(chunk)

    if total_bytes == 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Uploaded image file is empty.",
        )

    data = b"".join(chunks)
    ext = _detect_image_extension(data)
    if ext is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported or invalid image file. Only JPEG, PNG, and WebP images are allowed.",
        )
    return data, ext


def _normalize_evidence_summary(value: str | None) -> str:
    return (value or "").strip() or "Not yet reviewed"


async def _fetch_images_by_offer_ids(
    session: AsyncSession,
    offer_ids: list[int],
) -> dict[int, list[ProductOfferImage]]:
    """Load ordered gallery rows for offers when running against a real AsyncSession."""
    if not offer_ids or not isinstance(session, AsyncSession):
        return {}
    stmt = (
        select(ProductOfferImage)
        .where(ProductOfferImage.offer_id.in_(offer_ids))
        .order_by(
            ProductOfferImage.offer_id.asc(),
            ProductOfferImage.sort_order.asc(),
            ProductOfferImage.image_id.asc(),
        )
    )
    rows = (await session.exec(stmt)).all()
    grouped: dict[int, list[ProductOfferImage]] = {}
    for img in rows:
        grouped.setdefault(img.offer_id, []).append(img)
    return grouped


def _normalize_design_key(value: str | None) -> str:
    return " ".join((value or "").strip().lower().split())


async def _fetch_designs_by_ids(
    session: AsyncSession,
    design_ids: list[int],
) -> dict[int, CraftDesign]:
    """Load CraftDesign rows for seller offer serialization when using AsyncSession."""
    if not design_ids or not isinstance(session, AsyncSession):
        return {}
    stmt = select(CraftDesign).where(CraftDesign.design_id.in_(design_ids))
    rows = (await session.exec(stmt)).all()
    return {d.design_id: d for d in rows if d.design_id is not None}


def build_seller_profile_response(artisan: Artisan) -> SellerProfileResponse:
    """Serialize an Artisan record into a safe seller profile response."""
    return SellerProfileResponse.model_validate(artisan)


async def _get_owned_offer_or_error(
    session: AsyncSession,
    artisan: Artisan,
    offer_id: int,
) -> ProductOffer:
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
    return offer


def _reset_offer_evidence_review(offer: ProductOffer) -> None:
    """Return offer evidence status to pending and clear stale review metadata."""
    offer.product_evidence_status = ProductEvidenceStatus.PENDING
    offer.reviewed_at = None
    offer.reviewer_id = None
    offer.review_reason = None


def build_seller_offer_response(
    offer: ProductOffer,
    artisan_public_id: str | UUID,
    images: list[ProductOfferImage] | None = None,
    design: CraftDesign | None = None,
) -> SellerOfferResponse:
    """Serialize a ProductOffer record with visibility, gallery images, design status, and provenance."""
    serialized_images = [
        SellerOfferImageResponse.model_validate(img) for img in (images or [])
    ]
    design_status = getattr(design, "review_status", "approved") if design else "approved"
    if design_status not in {"pending", "approved", "rejected"}:
        design_status = "approved"
    design_reason = getattr(design, "review_reason", None) if design else None

    return SellerOfferResponse(
        offer_id=offer.offer_id,
        artisan_public_id=artisan_public_id,
        design_id=offer.design_id,
        title=offer.title,
        material=offer.material,
        price_inr=offer.price_inr,
        stock=offer.stock,
        is_listed=bool(getattr(offer, "is_listed", True)),
        image_url=offer.image_url,
        images=serialized_images,
        evidence_summary=_normalize_evidence_summary(offer.evidence_summary),
        product_evidence_status=offer.product_evidence_status,
        evidence_label=format_evidence_label(offer.product_evidence_status),
        public_provenance_id=offer.public_provenance_id,
        provenance_url=f"/verify/{offer.public_provenance_id}",
        reviewed_at=offer.reviewed_at,
        review_reason=offer.review_reason,
        design_review_status=design_status,
        design_review_reason=design_reason,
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


async def update_seller_avatar(
    session: AsyncSession,
    artisan: Artisan,
    upload: UploadFile,
    *,
    upload_dir: Path | str | None = None,
) -> SellerProfileResponse:
    """Validate and save a seller avatar image without altering verification status."""
    data, ext = await _read_validated_image_bytes(
        upload,
        max_bytes=MAX_AVATAR_BYTES,
        size_label="2 MB",
        subject_label="Profile picture",
    )
    upload_root = Path(upload_dir or settings.upload_dir).resolve()
    avatars_dir = upload_root / "avatars"
    avatars_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid4().hex}{ext}"
    target_path = avatars_dir / filename
    previous_url = artisan.profile_image_url

    async with aiofiles.open(target_path, "wb") as out_file:
        await out_file.write(data)

    artisan.profile_image_url = f"{_AVATAR_URL_PREFIX}{filename}"
    try:
        session.add(artisan)
        await session.flush()
        await session.refresh(artisan)
    except Exception:
        target_path.unlink(missing_ok=True)
        raise

    if previous_url and previous_url != artisan.profile_image_url:
        _delete_managed_file(previous_url, _AVATAR_URL_PREFIX, avatars_dir)

    return build_seller_profile_response(artisan)


async def delete_seller_avatar(
    session: AsyncSession,
    artisan: Artisan,
    *,
    upload_dir: Path | str | None = None,
) -> SellerProfileResponse:
    """Remove the seller's current profile photo cleanly and idempotently."""
    upload_root = Path(upload_dir or settings.upload_dir).resolve()
    avatars_dir = upload_root / "avatars"
    previous_url = artisan.profile_image_url
    if previous_url is None:
        return build_seller_profile_response(artisan)

    artisan.profile_image_url = None
    session.add(artisan)
    await session.flush()
    await session.refresh(artisan)

    _delete_managed_file(previous_url, _AVATAR_URL_PREFIX, avatars_dir)
    return build_seller_profile_response(artisan)


async def list_seller_offers(
    session: AsyncSession,
    artisan: Artisan,
    *,
    limit: int = 20,
    offset: int = 0,
    evidence_status: ProductEvidenceStatus | None = None,
    is_listed: bool | None = None,
) -> SellerOffersListResponse:
    """Return paginated offers belonging strictly to the authenticated seller."""
    filters = [ProductOffer.artisan_id == artisan.artisan_id]
    if evidence_status is not None:
        filters.append(ProductOffer.product_evidence_status == evidence_status)
    if is_listed is not None:
        filters.append(ProductOffer.is_listed.is_(is_listed))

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
    offer_ids = [o.offer_id for o in offers if o.offer_id is not None]
    design_ids = list({o.design_id for o in offers if o.design_id is not None})
    images_by_offer = await _fetch_images_by_offer_ids(session, offer_ids)
    designs_by_id = await _fetch_designs_by_ids(session, design_ids)

    return SellerOffersListResponse(
        artisan_public_id=artisan.public_id,
        total=total,
        limit=limit,
        offset=offset,
        items=[
            build_seller_offer_response(
                offer,
                artisan.public_id,
                images=images_by_offer.get(offer.offer_id),
                design=designs_by_id.get(offer.design_id),
            )
            for offer in offers
        ],
    )


async def get_seller_offer(
    session: AsyncSession,
    artisan: Artisan,
    offer_id: int,
) -> SellerOfferResponse:
    """Return a single owned ProductOffer with its gallery images."""
    offer = await _get_owned_offer_or_error(session, artisan, offer_id)
    images_by_offer = await _fetch_images_by_offer_ids(session, [offer.offer_id])
    designs_by_id = await _fetch_designs_by_ids(session, [offer.design_id])
    return build_seller_offer_response(
        offer,
        artisan.public_id,
        images=images_by_offer.get(offer.offer_id),
        design=designs_by_id.get(offer.design_id),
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
    if (
        getattr(design, "review_status", "approved") != "approved"
        and getattr(design, "submitted_by_artisan_public_id", None) != artisan.public_id
    ):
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
        is_listed=True,
        image_url=payload.image_url,
        evidence_summary=_normalize_evidence_summary(payload.evidence_summary),
        product_evidence_status=ProductEvidenceStatus.PENDING,
        public_provenance_id=f"offer-{uuid4().hex[:12]}",
    )
    session.add(offer)
    await session.flush()
    await session.refresh(offer)
    return build_seller_offer_response(offer, artisan.public_id, design=design)


async def submit_new_product_design_and_offer(
    session: AsyncSession,
    artisan: Artisan,
    payload: SellerNewProductCreate,
) -> SellerNewProductResponse:
    """Atomically create a pending seller-submitted CraftDesign and initial ProductOffer."""
    if artisan.verification_status != SellerVerificationStatus.APPROVED:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only approved sellers may submit new craft designs.",
        )

    all_designs = (await session.exec(select(CraftDesign))).all()
    approved_crafts: dict[str, str] = {}
    approved_districts: dict[str, str] = {}
    for entry in all_designs:
        if getattr(entry, "review_status", "approved") == "approved":
            approved_crafts[_normalize_design_key(entry.craft_name)] = entry.craft_name
            approved_districts[_normalize_design_key(entry.district)] = entry.district

    norm_craft = _normalize_design_key(payload.craft_name)
    norm_district = _normalize_design_key(payload.district)
    norm_name = _normalize_design_key(payload.design_name)

    canonical_craft = approved_crafts.get(norm_craft)
    if canonical_craft is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Craft category must match an existing approved ODOP catalog category.",
        )

    canonical_district = approved_districts.get(norm_district)
    if canonical_district is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="District must match an existing approved catalog district.",
        )

    for existing in all_designs:
        if getattr(existing, "review_status", "approved") == "rejected":
            continue
        existing_title = getattr(existing, "title", None)
        existing_district = _normalize_design_key(existing.district)
        existing_craft = _normalize_design_key(existing.craft_name)
        matches_named_design = (
            existing_title is not None
            and _normalize_design_key(existing_title) == norm_name
            and existing_craft == norm_craft
            and existing_district == norm_district
        )
        matches_curated_design = (
            existing_title is None
            and existing_craft == norm_name
            and existing_district == norm_district
        )
        if matches_named_design or matches_curated_design:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"A matching craft design already exists in the catalog (Design #{existing.design_id}). "
                    "Use Create Offer to list your offer under the existing design instead."
                ),
            )

    new_design = CraftDesign(
        title=payload.design_name,
        craft_name=canonical_craft,
        district=canonical_district,
        description=payload.description,
        cultural_story="",
        source_references=[],
        submitted_by_artisan_public_id=str(artisan.public_id),
        review_status="pending",
    )
    session.add(new_design)
    await session.flush()
    await session.refresh(new_design)

    offer = ProductOffer(
        artisan_id=artisan.artisan_id,
        design_id=new_design.design_id,
        title=payload.offer_title or payload.design_name,
        material=payload.material,
        price_inr=payload.price_inr,
        stock=payload.stock,
        is_listed=True,
        image_url=None,
        evidence_summary=_normalize_evidence_summary(payload.evidence_summary),
        product_evidence_status=ProductEvidenceStatus.PENDING,
        public_provenance_id=f"offer-{uuid4().hex[:12]}",
    )
    session.add(offer)
    await session.flush()
    await session.refresh(offer)

    design_summary = SellerSubmittedDesignSummary(
        design_id=new_design.design_id,
        design_name=new_design.title or new_design.craft_name,
        craft_name=new_design.craft_name,
        district=new_design.district,
        description=new_design.description,
        submitted_by_artisan_public_id=artisan.public_id,
        review_status="pending",
        reviewed_at=new_design.reviewed_at,
        review_reason=new_design.review_reason,
    )
    offer_response = build_seller_offer_response(
        offer,
        artisan.public_id,
        images=[],
        design=new_design,
    )
    return SellerNewProductResponse(design=design_summary, offer=offer_response)


async def update_seller_offer(
    session: AsyncSession,
    artisan: Artisan,
    offer_id: int,
    payload: SellerOfferUpdate,
) -> SellerOfferResponse:
    """Update an owned offer; reset evidence review on proof-bearing changes only."""
    offer = await _get_owned_offer_or_error(session, artisan, offer_id)

    updates = {
        key: value
        for key, value in payload.model_dump(exclude_unset=True).items()
        if value is not None
    }
    if updates.get("is_listed") is True and (
        artisan.verification_status != SellerVerificationStatus.APPROVED
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only approved sellers may relist public offers.",
        )

    images_by_offer = await _fetch_images_by_offer_ids(session, [offer.offer_id])
    designs_by_id = await _fetch_designs_by_ids(session, [offer.design_id])
    design = designs_by_id.get(offer.design_id)
    if not updates:
        return build_seller_offer_response(
            offer,
            artisan.public_id,
            images=images_by_offer.get(offer.offer_id),
            design=design,
        )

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
        return build_seller_offer_response(
            offer,
            artisan.public_id,
            images=images_by_offer.get(offer.offer_id),
            design=design,
        )

    if requires_reverification:
        _reset_offer_evidence_review(offer)

    session.add(offer)
    await session.flush()
    await session.refresh(offer)
    return build_seller_offer_response(
        offer,
        artisan.public_id,
        images=images_by_offer.get(offer.offer_id),
        design=design,
    )


async def upload_offer_image(
    session: AsyncSession,
    artisan: Artisan,
    offer_id: int,
    upload: UploadFile,
    *,
    upload_dir: Path | str | None = None,
) -> SellerOfferResponse:
    """Upload a gallery photo for an owned offer, keeping ProductOffer.image_url synced to cover."""
    offer = await _get_owned_offer_or_error(session, artisan, offer_id)
    existing = (await _fetch_images_by_offer_ids(session, [offer_id])).get(offer_id, [])
    if len(existing) >= MAX_OFFER_IMAGES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Maximum of {MAX_OFFER_IMAGES} photos per offer allowed.",
        )

    data, ext = await _read_validated_image_bytes(
        upload,
        max_bytes=MAX_OFFER_IMAGE_BYTES,
        size_label="5 MB",
        subject_label="Product photo",
    )

    upload_root = Path(upload_dir or settings.upload_dir).resolve()
    offer_dir = upload_root / "offers" / str(offer_id)
    offer_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid4().hex}{ext}"
    target_path = offer_dir / filename
    async with aiofiles.open(target_path, "wb") as out_file:
        await out_file.write(data)

    image_url = f"{_OFFER_URL_PREFIX}{offer_id}/{filename}"
    has_cover = any(img.is_cover for img in existing)
    next_sort = (max((img.sort_order for img in existing), default=-1) + 1)

    new_image = ProductOfferImage(
        offer_id=offer_id,
        image_url=image_url,
        sort_order=next_sort,
        is_cover=not has_cover,
    )

    try:
        session.add(new_image)
        if new_image.is_cover:
            offer.image_url = image_url
        _reset_offer_evidence_review(offer)
        session.add(offer)
        await session.flush()
        await session.refresh(offer)
    except Exception:
        target_path.unlink(missing_ok=True)
        raise

    updated_images = (await _fetch_images_by_offer_ids(session, [offer_id])).get(
        offer_id, []
    )
    return build_seller_offer_response(offer, artisan.public_id, images=updated_images)


async def set_offer_cover_image(
    session: AsyncSession,
    artisan: Artisan,
    offer_id: int,
    image_id: int,
) -> SellerOfferResponse:
    """Set an existing gallery photo as cover and sync ProductOffer.image_url."""
    offer = await _get_owned_offer_or_error(session, artisan, offer_id)
    images = (await _fetch_images_by_offer_ids(session, [offer_id])).get(offer_id, [])

    target = next((img for img in images if img.image_id == image_id), None)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Offer photo not found.",
        )

    for img in images:
        img.is_cover = img.image_id == image_id
        session.add(img)
    offer.image_url = target.image_url
    session.add(offer)
    await session.flush()
    await session.refresh(offer)

    updated_images = (await _fetch_images_by_offer_ids(session, [offer_id])).get(
        offer_id, []
    )
    return build_seller_offer_response(offer, artisan.public_id, images=updated_images)


async def reorder_offer_images(
    session: AsyncSession,
    artisan: Artisan,
    offer_id: int,
    payload: SellerOfferImagesReorderRequest,
) -> SellerOfferResponse:
    """Reorder gallery photos for an owned offer cleanly without resetting evidence status."""
    offer = await _get_owned_offer_or_error(session, artisan, offer_id)
    images = (await _fetch_images_by_offer_ids(session, [offer_id])).get(offer_id, [])
    by_id = {img.image_id: img for img in images}

    if len(payload.image_ids) != len(by_id) or set(payload.image_ids) != set(by_id.keys()):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Ordered image_ids must match the exact set of photos on this offer.",
        )

    if payload.cover_image_id is not None and payload.cover_image_id not in by_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="cover_image_id must belong to this offer.",
        )

    for idx, img_id in enumerate(payload.image_ids):
        img = by_id[img_id]
        img.sort_order = idx
        if payload.cover_image_id is not None:
            img.is_cover = img_id == payload.cover_image_id
        session.add(img)

    if payload.cover_image_id is not None:
        offer.image_url = by_id[payload.cover_image_id].image_url
        session.add(offer)

    await session.flush()
    await session.refresh(offer)
    updated_images = (await _fetch_images_by_offer_ids(session, [offer_id])).get(
        offer_id, []
    )
    return build_seller_offer_response(offer, artisan.public_id, images=updated_images)


async def delete_offer_image(
    session: AsyncSession,
    artisan: Artisan,
    offer_id: int,
    image_id: int,
    *,
    upload_dir: Path | str | None = None,
) -> SellerOfferResponse:
    """Delete a gallery photo, promote next cover if needed, and reset evidence review."""
    offer = await _get_owned_offer_or_error(session, artisan, offer_id)
    images = (await _fetch_images_by_offer_ids(session, [offer_id])).get(offer_id, [])

    target = next((img for img in images if img.image_id == image_id), None)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Offer photo not found.",
        )

    deleted_url = target.image_url
    was_cover = target.is_cover
    remaining = [img for img in images if img.image_id != image_id]

    await session.delete(target)
    for idx, img in enumerate(remaining):
        img.sort_order = idx
        if was_cover:
            img.is_cover = idx == 0
        session.add(img)

    if remaining:
        cover = next((img for img in remaining if img.is_cover), remaining[0])
        if not cover.is_cover:
            cover.is_cover = True
            session.add(cover)
        offer.image_url = cover.image_url
    else:
        offer.image_url = None

    _reset_offer_evidence_review(offer)
    session.add(offer)
    await session.flush()
    await session.refresh(offer)

    upload_root = Path(upload_dir or settings.upload_dir).resolve()
    _delete_managed_file(deleted_url, _OFFER_URL_PREFIX, upload_root / "offers")

    updated_images = (await _fetch_images_by_offer_ids(session, [offer_id])).get(
        offer_id, []
    )
    return build_seller_offer_response(offer, artisan.public_id, images=updated_images)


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
