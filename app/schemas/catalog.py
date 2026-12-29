from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models.artisan import SellerVerificationStatus
from app.models.product_offer import ProductEvidenceStatus


class SourceReference(BaseModel):
    """Trusted cultural source citation for a craft design."""

    title: str
    url: str


class CraftDesignSummary(BaseModel):
    """Public craft design list item."""

    model_config = ConfigDict(from_attributes=True)

    design_id: int
    title: str | None = None
    craft_name: str
    district: str
    description: str


class CraftDesignDetail(CraftDesignSummary):
    """Full craft design detail including cultural story and sources."""

    cultural_story: str
    source_references: list[SourceReference]


class OfferSummary(BaseModel):
    """Public offer summary for a design, matching backendcontract.md."""

    offer_id: int
    artisan_name: str
    price_inr: int
    seller_status: SellerVerificationStatus
    product_evidence_status: ProductEvidenceStatus
    provenance_url: str


class DesignOffersResponse(BaseModel):
    """Public offers listing for a craft design."""

    design_id: int
    craft_name: str
    offers: list[OfferSummary]


class OfferImageSummary(BaseModel):
    """Public gallery photo metadata for a product offer."""

    model_config = ConfigDict(from_attributes=True)

    image_id: int
    image_url: str
    sort_order: int
    is_cover: bool


class OfferDetail(BaseModel):
    """Single public offer detail from an approved seller."""

    offer_id: int
    design_id: int
    craft_name: str
    artisan_public_id: UUID
    artisan_name: str
    title: str
    material: str
    price_inr: int
    stock: int
    image_url: str | None
    images: list[OfferImageSummary] = Field(default_factory=list)
    seller_status: SellerVerificationStatus
    product_evidence_status: ProductEvidenceStatus
    evidence_summary: str
    provenance_url: str


class ArtisanPublicProfile(BaseModel):
    """Public artisan profile without private email, credentials, or internal ID."""

    model_config = ConfigDict(from_attributes=True)

    public_id: UUID
    name: str
    district: str
    craft: str
    personal_story: str
    credential_summary: str
    profile_image_url: str | None = None
    verification_status: SellerVerificationStatus
