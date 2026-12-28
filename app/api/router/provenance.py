from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.dependencies import get_session
from app.schemas.provenance import ProvenanceRecordResponse
from app.services import provenance_service

router = APIRouter(tags=["Provenance"])


@router.get("/verify/{public_id}", response_model=ProvenanceRecordResponse)
async def verify_provenance_route(
    public_id: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ProvenanceRecordResponse:
    """Return the public provenance summary for a product offer."""
    return await provenance_service.get_provenance_or_404(session, public_id)


@router.get(
    "/verify/{public_id}/qr",
    responses={
        200: {"content": {"image/png": {}}},
        404: {"description": "Provenance record not found"},
    },
)
async def verify_provenance_qr_route(
    public_id: str,
    request: Request,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    """Return a PNG QR code linking to the offer's provenance endpoint."""
    png_bytes = await provenance_service.get_provenance_qr_png(
        session,
        public_id,
        request_base_url=str(request.base_url),
    )
    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={"Cache-Control": "no-store"},
    )
