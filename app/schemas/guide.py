from pydantic import BaseModel, ConfigDict, Field

from app.models.artisan import SellerVerificationStatus
from app.models.product_offer import ProductEvidenceStatus


class GuideAskRequest(BaseModel):
    """Request payload for the grounded cultural & marketplace guide."""

    model_config = ConfigDict(extra="forbid")

    question: str = Field(min_length=1, max_length=1000)
    offer_ids: list[int] | None = None
    design_id: int | None = None
    max_price_inr: int | None = Field(default=None, ge=0)


class GuideSource(BaseModel):
    """Retrieved cultural passage attribution."""

    title: str
    url: str
    excerpt: str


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
    """Grounded guide response with source citations and SQL offer facts."""

    answer: str
    sources: list[GuideSource]
    matched_offers: list[GuideMatchedOffer]
    used_fallback: bool
    disclaimer: str
