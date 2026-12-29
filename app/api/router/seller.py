from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile, status
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.config import settings

from app.api.dependencies import get_current_artisan, get_session
from app.models import Artisan
from app.models.product_offer import ProductEvidenceStatus
from app.schemas.seller import (
    SellerNewProductCreate,
    SellerNewProductResponse,
    SellerOfferCreate,
    SellerOfferImagesReorderRequest,
    SellerOfferResponse,
    SellerOffersListResponse,
    SellerOfferUpdate,
    SellerOrdersResponse,
    SellerProfileResponse,
    SellerProfileUpdate,
)
from app.services import seller_service

router = APIRouter(tags=["Seller"])


@router.get("/seller/me", response_model=SellerProfileResponse)
async def get_seller_me_route(
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
) -> SellerProfileResponse:
    """Return the authenticated seller's profile and verification status."""
    return seller_service.build_seller_profile_response(artisan)


@router.patch("/seller/me", response_model=SellerProfileResponse)
async def patch_seller_me_route(
    payload: SellerProfileUpdate,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerProfileResponse:
    """Update allowed profile fields; material identity/credential edits trigger re-verification."""
    return await seller_service.update_seller_profile(session, artisan, payload)


@router.put("/seller/me/avatar", response_model=SellerProfileResponse)
async def put_seller_avatar_route(
    request: Request,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
    file: UploadFile = File(...),
) -> SellerProfileResponse:
    """Upload or replace the authenticated seller's profile picture."""
    upload_dir = getattr(request.app.state, "upload_dir", None) or Path(
        settings.upload_dir
    )
    return await seller_service.update_seller_avatar(
        session, artisan, file, upload_dir=upload_dir
    )


@router.delete("/seller/me/avatar", response_model=SellerProfileResponse)
async def delete_seller_avatar_route(
    request: Request,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerProfileResponse:
    """Delete the authenticated seller's profile picture."""
    upload_dir = getattr(request.app.state, "upload_dir", None) or Path(
        settings.upload_dir
    )
    return await seller_service.delete_seller_avatar(
        session, artisan, upload_dir=upload_dir
    )


@router.get("/seller/offers", response_model=SellerOffersListResponse)
async def list_seller_offers_route(
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    status_filter: ProductEvidenceStatus | None = Query(default=None, alias="status"),
    is_listed: bool | None = Query(default=None),
) -> SellerOffersListResponse:
    """List the authenticated seller's own offers with pagination and optional status/visibility filters."""
    return await seller_service.list_seller_offers(
        session,
        artisan,
        limit=limit,
        offset=offset,
        evidence_status=status_filter,
        is_listed=is_listed,
    )


@router.get("/seller/offers/{offer_id}", response_model=SellerOfferResponse)
async def get_seller_offer_route(
    offer_id: int,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerOfferResponse:
    """Fetch a single product offer owned by the authenticated seller."""
    return await seller_service.get_seller_offer(session, artisan, offer_id)


@router.post(
    "/seller/products/new",
    response_model=SellerNewProductResponse,
    status_code=status.HTTP_201_CREATED,
)
async def submit_new_product_route(
    payload: SellerNewProductCreate,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerNewProductResponse:
    """Submit a genuinely new craft design + initial product offer (approved sellers only)."""
    return await seller_service.submit_new_product_design_and_offer(
        session, artisan, payload
    )


@router.post(
    "/seller/offers",
    response_model=SellerOfferResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_seller_offer_route(
    payload: SellerOfferCreate,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerOfferResponse:
    """Publish a new product offer (approved sellers only; evidence starts pending)."""
    return await seller_service.create_seller_offer(session, artisan, payload)


@router.patch("/seller/offers/{offer_id}", response_model=SellerOfferResponse)
async def update_seller_offer_route(
    offer_id: int,
    payload: SellerOfferUpdate,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerOfferResponse:
    """Update an owned offer; proof-bearing changes reset evidence review to pending."""
    return await seller_service.update_seller_offer(
        session, artisan, offer_id, payload
    )


@router.post(
    "/seller/offers/{offer_id}/images",
    response_model=SellerOfferResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_offer_image_route(
    offer_id: int,
    request: Request,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
    file: UploadFile = File(...),
) -> SellerOfferResponse:
    """Upload a gallery photo (<= 5 MB JPEG/PNG/WebP, max 6 photos) for an owned offer."""
    upload_dir = getattr(request.app.state, "upload_dir", None) or Path(
        settings.upload_dir
    )
    return await seller_service.upload_offer_image(
        session, artisan, offer_id, file, upload_dir=upload_dir
    )


@router.patch(
    "/seller/offers/{offer_id}/images/order",
    response_model=SellerOfferResponse,
)
async def reorder_offer_images_route(
    offer_id: int,
    payload: SellerOfferImagesReorderRequest,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerOfferResponse:
    """Reorder gallery photos (and optionally update cover) for an owned offer."""
    return await seller_service.reorder_offer_images(
        session, artisan, offer_id, payload
    )


@router.patch(
    "/seller/offers/{offer_id}/images/{image_id}/cover",
    response_model=SellerOfferResponse,
)
async def set_offer_cover_image_route(
    offer_id: int,
    image_id: int,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerOfferResponse:
    """Set the chosen gallery photo as cover for an owned offer."""
    return await seller_service.set_offer_cover_image(
        session, artisan, offer_id, image_id
    )


@router.delete(
    "/seller/offers/{offer_id}/images/{image_id}",
    response_model=SellerOfferResponse,
)
async def delete_offer_image_route(
    offer_id: int,
    image_id: int,
    request: Request,
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerOfferResponse:
    """Remove a gallery photo from an owned offer and delete managed disk media."""
    upload_dir = getattr(request.app.state, "upload_dir", None) or Path(
        settings.upload_dir
    )
    return await seller_service.delete_offer_image(
        session, artisan, offer_id, image_id, upload_dir=upload_dir
    )


@router.get("/seller/orders", response_model=SellerOrdersResponse)
async def list_seller_orders_route(
    artisan: Annotated[Artisan, Depends(get_current_artisan)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SellerOrdersResponse:
    """List order line items for the authenticated seller without consumer PII."""
    return await seller_service.list_seller_orders(session, artisan)
