from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.artisan import SellerVerificationStatus
from app.models.product_offer import ProductEvidenceStatus


class GuideAskRequest(BaseModel):
    """Request payload for the grounded cultural & marketplace guide."""

    model_config = ConfigDict(extra="forbid")

    question: str = Field(min_length=1, max_length=1000)
    conversation_id: str | None = Field(default=None, max_length=64)
    offer_ids: list[int] | None = None
    design_id: int | None = None
    max_price_inr: int | None = Field(default=None, ge=0)

    @field_validator("question")
    @classmethod
    def _validate_non_blank_question(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Question cannot be blank.")
        return cleaned


class GuideSource(BaseModel):
    """Retrieved cultural passage attribution."""

    title: str
    url: str
    excerpt: str
    score: float | None = None


class GuideMatchedOffer(BaseModel):
    """Authoritative SQL snapshot for a matching public offer."""

    offer_id: int
    artisan_name: str
    craft_name: str
    title: str
    price_inr: int
    stock: int
    seller_status: SellerVerificationStatus
    product_evidence_status: ProductEvidenceStatus
    provenance_url: str


class GuideAskResponse(BaseModel):
    """Grounded guide response with conversation ID, citations, and SQL facts."""

    conversation_id: str
    answer: str
    sources: list[GuideSource]
    matched_offers: list[GuideMatchedOffer]
    used_fallback: bool
    semantic_retrieval_used: bool
    retrieval_mode: Literal["semantic", "lexical_fallback", "none"]
    fallback_reason: str | None = None
    needs_clarification: bool = False
    disclaimer: str
