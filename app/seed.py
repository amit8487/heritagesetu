from typing import TypeVar

from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.config import settings
from app.core.security import hash_password
from app.models import (
    Artisan,
    Consumer,
    CraftDesign,
    ProductEvidenceStatus,
    ProductOffer,
    SellerVerificationStatus,
    utc_now,
)

ModelT = TypeVar("ModelT", bound=SQLModel)

# Synthetic demo password used only for local hackathon seed fixtures.
SYNTHETIC_DEMO_PASSWORD = "demo-password-synthetic"


async def _ensure_record(
    session: AsyncSession,
    model_cls: type[ModelT],
    pk: int,
    instance: ModelT,
) -> ModelT:
    """Insert a deterministic synthetic record if its primary key does not exist."""
    existing = await session.get(model_cls, pk)
    if existing is not None:
        return existing
    session.add(instance)
    return instance


async def seed_demo_data(session: AsyncSession) -> None:
    """Populate idempotent synthetic demo records matching backendcontract.md."""
    now = utc_now()
    demo_hash = hash_password(SYNTHETIC_DEMO_PASSWORD)

    await _ensure_record(
        session,
        CraftDesign,
        10,
        CraftDesign(
            design_id=10,
            craft_name="Banarasi Saree",
            district="Varanasi",
            description="Handwoven silk saree featuring traditional zari brocade motifs from Varanasi.",
            cultural_story=(
                "Synthetic demo cultural context: Banarasi weaving in Varanasi is celebrated for "
                "intricate silk brocade patterns passed down across artisan clusters."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Varanasi Banarasi Silk Saree",
                    "url": "https://odopup.in/en/product/banarasi-saree",
                }
            ],
        ),
    )

    await _ensure_record(
        session,
        Artisan,
        1,
        Artisan(
            artisan_id=1,
            public_id="11111111-1111-4111-8111-111111111101",
            name="Ravi Weavers",
            email="ravi.weavers.demo@example.com",
            password_hash=demo_hash,
            district="Varanasi",
            craft="Banarasi Saree",
            personal_story="Synthetic demo profile for a multi-generation Varanasi handloom workshop.",
            credential_summary="Synthetic demo artisan cluster ID",
            verification_status=SellerVerificationStatus.APPROVED,
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Synthetic demo seller credentials reviewed",
        ),
    )

    await _ensure_record(
        session,
        Artisan,
        2,
        Artisan(
            artisan_id=2,
            public_id="22222222-2222-4222-8222-222222222202",
            name="Sharma Handloom",
            email="sharma.handloom.demo@example.com",
            password_hash=demo_hash,
            district="Varanasi",
            craft="Banarasi Saree",
            personal_story="Synthetic demo profile for a Varanasi silk weaving collective.",
            credential_summary="Synthetic demo loom registration summary",
            verification_status=SellerVerificationStatus.APPROVED,
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Synthetic demo seller credentials reviewed",
        ),
    )

    await _ensure_record(
        session,
        Artisan,
        3,
        Artisan(
            artisan_id=3,
            public_id="33333333-3333-4333-8333-333333333303",
            name="Kashi Loom Collective",
            email="kashi.pending.demo@example.com",
            password_hash=demo_hash,
            district="Varanasi",
            craft="Banarasi Saree",
            personal_story="Synthetic demo pending seller awaiting verification.",
            credential_summary="Synthetic demo pending credential submission",
            verification_status=SellerVerificationStatus.PENDING,
        ),
    )

    await session.flush()

    await _ensure_record(
        session,
        ProductOffer,
        101,
        ProductOffer(
            offer_id=101,
            artisan_id=1,
            design_id=10,
            title="Banarasi Saree",
            material="Silk",
            price_inr=2000,
            stock=5,
            image_url=None,
            evidence_summary="Not yet reviewed",
            product_evidence_status=ProductEvidenceStatus.PENDING,
            public_provenance_id="demo-101",
        ),
    )

    await _ensure_record(
        session,
        ProductOffer,
        102,
        ProductOffer(
            offer_id=102,
            artisan_id=2,
            design_id=10,
            title="Banarasi Saree",
            material="Katan Silk",
            price_inr=2400,
            stock=4,
            image_url=None,
            evidence_summary="Synthetic demo weave and loom evidence reviewed",
            product_evidence_status=ProductEvidenceStatus.REVIEWED,
            public_provenance_id="demo-102",
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Synthetic demo evidence reviewed (not government certification)",
        ),
    )

    await _ensure_record(
        session,
        ProductOffer,
        103,
        ProductOffer(
            offer_id=103,
            artisan_id=3,
            design_id=10,
            title="Banarasi Saree",
            material="Silk Brocade",
            price_inr=1800,
            stock=3,
            image_url=None,
            evidence_summary="Not yet reviewed",
            product_evidence_status=ProductEvidenceStatus.PENDING,
            public_provenance_id="demo-103",
        ),
    )

    await _ensure_record(
        session,
        Consumer,
        1,
        Consumer(
            consumer_id=1,
            public_id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
            name="Asha Demo Buyer",
            email="asha.buyer.demo@example.com",
            password_hash=demo_hash,
        ),
    )

    await session.commit()
