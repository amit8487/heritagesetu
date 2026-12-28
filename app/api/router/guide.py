from typing import Annotated

from fastapi import APIRouter, Depends
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.dependencies import (
    GuidePrincipal,
    get_optional_guide_principal,
    get_session,
)
from app.rag.generation import generate_guide_response
from app.schemas.guide import GuideAskRequest, GuideAskResponse

router = APIRouter(prefix="/guide", tags=["Cultural RAG Guide"])


@router.post("/ask", response_model=GuideAskResponse)
async def ask_guide_route(
    payload: GuideAskRequest,
    session: Annotated[AsyncSession, Depends(get_session)],
    principal: Annotated[GuidePrincipal, Depends(get_optional_guide_principal)],
) -> GuideAskResponse:
    """Answer cultural and offer questions grounded in Chroma embeddings and SQL."""
    return await generate_guide_response(session, payload, principal=principal)
