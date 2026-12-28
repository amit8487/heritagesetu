"""Public provenance verification and QR code routes."""

from typing import Annotated

from fastapi import APIRouter, Depends, Response
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.dependencies import get_session
from app.schemas.provenance import ProvenanceRecordResponse
from app.services.provenance_service import get_provenance_or_404, get_provenance_qr_png

router = APIRouter(tags=["Provenance"])


@router.get("/verify/{public_id}", response_model=ProvenanceRecordResponse)
async def verify_provenance(
    public_id: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ProvenanceRecordResponse:
    """Return the public provenance summary for a product offer."""
    return await get_provenance_or_404(session, public_id)


@router.get(
    "/verify/{public_id}/qr",
    responses={
        200: {"content": {"image/png": {}}},
        404: {"description": "Provenance record not found"},
    },
)
async def verify_provenance_qr(
    public_id: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    """Return a PNG QR code pointing to the offer's provenance verification endpoint."""
    png_bytes = await get_provenance_qr_png(session, public_id)
    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={"Cache-Control": "no-store"},
    )
