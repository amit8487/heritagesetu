import asyncio
from typing import TypeVar

from sqlalchemy import func
from sqlmodel import SQLModel, select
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
    """Populate the baseline contract-compatible synthetic demo records."""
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
                "Banarasi weaving in Varanasi is celebrated for intricate silk and zari brocade "
                "patterns woven on traditional pit looms across hereditary artisan clusters."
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
            personal_story="Multi-generation Varanasi handloom workshop specializing in silk and zari brocade weaves.",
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
            personal_story="Varanasi silk weaving collective preserving katan and tanchoi loom techniques.",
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
            personal_story="Varanasi handloom collective awaiting seller account verification.",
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
            evidence_summary="Demo weave and loom evidence reviewed",
            product_evidence_status=ProductEvidenceStatus.REVIEWED,
            public_provenance_id="demo-102",
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Demo evidence reviewed (not government certification)",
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


async def seed_rich_odop_demo(session: AsyncSession) -> dict[str, int]:
    """
    Idempotently expand the local demo database with 6 Uttar Pradesh ODOP craft
    categories, multiple specific traditional designs per category, regional approved
    artisans, and comparable multi-artisan product offers.
    Preserves baseline seed_demo_data records intact.
    """
    await seed_demo_data(session)

    now = utc_now()
    demo_hash = hash_password(SYNTHETIC_DEMO_PASSWORD)

    extended_designs = [
        # Varanasi — Banarasi Saree (sub-designs keeping "Banarasi Saree" filterable via craft param)
        CraftDesign(
            design_id=11,
            craft_name="Katan Silk Jangla Banarasi Saree",
            district="Varanasi",
            description="Fine two-ply twisted Katan silk saree covered in running floral jangla creepers woven with antique zari.",
            cultural_story=(
                "Jangla weaving drapes dense vine-and-blossom motifs edge to edge across twisted mulberry Katan warp threads, "
                "one of Varanasi's oldest celebratory loom compositions."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Varanasi Banarasi Silk Saree",
                    "url": "https://odopup.in/en/product/banarasi-saree",
                },
                {
                    "title": "Varanasi District ODOP Heritage Overview",
                    "url": "https://varanasi.nic.in/en/one-district-one-product/",
                },
            ],
        ),
        CraftDesign(
            design_id=12,
            craft_name="Kadwa Floral Butidar Banarasi Saree",
            district="Varanasi",
            description="Hand-interlocked kadwa brocade saree featuring spaced floral butis with crisp reverse selvedges.",
            cultural_story=(
                "Using the labour-intensive kadwa technique, separate small spools interlock each motif cleanly into the base silk "
                "without floating weft threads underneath."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Varanasi Banarasi Silk Saree",
                    "url": "https://odopup.in/en/product/banarasi-saree",
                }
            ],
        ),
        CraftDesign(
            design_id=13,
            craft_name="Tanchoi Zari Brocade Banarasi Saree",
            district="Varanasi",
            description="Lightweight satin-ground Banarasi saree woven with supplementary silk and subtle zari weft patterning.",
            cultural_story=(
                "Known for its smooth drape and delicate tapestry-like weave without heavy backing floats, Tanchoi weaving "
                "thrives in Varanasi's family loom workshops."
            ),
            source_references=[
                {
                    "title": "Varanasi District ODOP Heritage Overview",
                    "url": "https://varanasi.nic.in/en/one-district-one-product/",
                }
            ],
        ),
        CraftDesign(
            design_id=14,
            craft_name="Kora Organza Floral Zari Banarasi Saree",
            district="Varanasi",
            description="Crisp un-degummed kora silk organza saree framed with temple borders and delicate metallic zari pallu bands.",
            cultural_story=(
                "Kora organza retains natural silk sericin for an architectural sheen, balancing sheer lightness against woven "
                "shikargah and geometric Banarasi border traditions."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Varanasi Banarasi Silk Saree",
                    "url": "https://odopup.in/en/product/banarasi-saree",
                }
            ],
        ),
        CraftDesign(
            design_id=27,
            craft_name="Khaddi Georgette Zari Banarasi Saree",
            district="Varanasi",
            description="Fluid handwoven khaddi georgette saree featuring twisted silk weft ripples accented with silver- and gold-toned zari bands.",
            cultural_story=(
                "Tightly twisted silk crepe yarns give khaddi georgette Banarasi sarees a light, breathable drape prized across "
                "Varanasi ateliers for hand-dyed and zari-bordered festive weaves."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Varanasi Banarasi Silk Saree",
                    "url": "https://odopup.in/en/product/banarasi-saree",
                }
            ],
        ),
        CraftDesign(
            design_id=32,
            craft_name="Kannauj Attar",
            district="Kannauj",
            description="Small-batch botanical perfume distilled over wood fires in copper deg stills and condensed into aged sandalwood base oil.",
            cultural_story=(
                "Perfumers in Kannauj preserve the traditional hydro-distillation deg-bhapka method, capturing seasonal rose and "
                "monsoon earth aromatics without synthetic solvents."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Kannauj Perfume",
                    "url": "https://odopup.in/en/product/perfume",
                }
            ],
        ),
        # Lucknow — Lucknow Chikankari
        CraftDesign(
            design_id=15,
            craft_name="Lucknow Chikankari — Shadow-Work Mulmul Kurta",
            district="Lucknow",
            description="Breathable cotton mulmul kurta hand-embroidered with crisp shadow-work bakhiya stitches and jaali lattice.",
            cultural_story=(
                "In Lucknow's old craft mohallas, chikankari embroiderers reverse-stitch bakhiya along the underside of fine muslin "
                "so the motifs radiate softly through the sheer weave."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Lucknow Chikankari & Zari-Zardozi",
                    "url": "https://odopup.in/en/product/chikankari-and-zari-zardozi",
                }
            ],
        ),
        CraftDesign(
            design_id=16,
            craft_name="Lucknow Chikankari — Tepchi & Bakhiya Hand-Embroidered Saree",
            district="Lucknow",
            description="Ivory handloom cotton saree adorned with linear tepchi running stitches, murri knots, and phanda millet motifs.",
            cultural_story=(
                "Traditional chikankari blends over thirty distinct hand stitches, pairing straight tepchi outlines with dense floral "
                "knots carved first using temporary wooden block prints."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Lucknow Chikankari & Zari-Zardozi",
                    "url": "https://odopup.in/en/product/chikankari-and-zari-zardozi",
                }
            ],
        ),
        CraftDesign(
            design_id=17,
            craft_name="Lucknow Chikankari — Mukaish Embellished Chanderi Dupatta",
            district="Lucknow",
            description="Lightweight silk-cotton dupatta uniting hand chikankari floral needlework with fine metallic badla mukaish dots.",
            cultural_story=(
                "Combining needle embroidery with pinched metallic mukaish highlights traces directly to Awadhi court textile "
                "ateliers designed to catch gentle lantern and daylight."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Lucknow Chikankari & Zari-Zardozi",
                    "url": "https://odopup.in/en/product/chikankari-and-zari-zardozi",
                }
            ],
        ),
        # Moradabad — Moradabad Brassware
        CraftDesign(
            design_id=18,
            craft_name="Moradabad Brassware — Nakshi Hand-Engraved Brass Aftaba Urn",
            district="Moradabad",
            description="Spun and cast heritage brass pitcher adorned with freehand nakshi chisel floral scrollwork.",
            cultural_story=(
                "Moradabad metalworkers shape brass sheets and castings before artisans tap delicate floral arabesques directly into "
                "the warm metal using fine steel chisels."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Moradabad Metal Craft",
                    "url": "https://odopup.in/en/product/metal-craft",
                }
            ],
        ),
        CraftDesign(
            design_id=19,
            craft_name="Moradabad Brassware — Jaali Pierced Heritage Brass Lantern",
            district="Moradabad",
            description="Hand-pierced brass tabletop lantern perforated with geometric jaali filigree to cast warm patterned light.",
            cultural_story=(
                "Pierced jaali fretwork demands steady drill and file control over seasoned brassware, transforming everyday domestic "
                "vessels and lamps into architectural silhouettes."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Moradabad Metal Craft",
                    "url": "https://odopup.in/en/product/metal-craft",
                }
            ],
        ),
        CraftDesign(
            design_id=20,
            craft_name="Moradabad Brassware — Meenakari Floral Brass Serving Thali",
            district="Moradabad",
            description="Scalloped heritage brass platter featuring engraved recesses filled with restrained earthy and ivory enamel.",
            cultural_story=(
                "In Moradabad's lacquer-enamel traditions, engraved floral pockets hold contrasting colour inlays that accent the "
                "antique-gold warmth of the surrounding brass."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Moradabad Metal Craft",
                    "url": "https://odopup.in/en/product/metal-craft",
                }
            ],
        ),
        # Khurja — Khurja Pottery
        CraftDesign(
            design_id=21,
            craft_name="Khurja Pottery — Mughal Blue Floral Ceramic Teapot",
            district="Khurja",
            description="Wheel-thrown stoneware teapot hand-painted in cobalt blue and olive botanical brushwork under a clear glaze.",
            cultural_story=(
                "Khurja's studio potters blend refined local clay bodies with raised relief piping and mineral brushwork baked in "
                "traditional kilns across Bulandshahr district."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Bulandshahr Ceramic Products (Khurja Pottery)",
                    "url": "https://odopup.in/en/product/ceramic-products",
                }
            ],
        ),
        CraftDesign(
            design_id=22,
            craft_name="Khurja Pottery — Hand-Painted Glazed Heritage Vase",
            district="Khurja",
            description="High-fired ceramic vase glazed in warm ivory crackle and earthen terracotta floral medallions.",
            cultural_story=(
                "Known across North India for durable tableware and architectural ceramic glazes, Khurja craft workshops balance wheel "
                "symmetry with hand-brushed botanicals."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Bulandshahr Ceramic Products (Khurja Pottery)",
                    "url": "https://odopup.in/en/product/ceramic-products",
                }
            ],
        ),
        # Bhadohi — Bhadohi Carpet
        CraftDesign(
            design_id=23,
            craft_name="Bhadohi Carpet — Hand-Knotted Wool Persian Medallion Carpet",
            district="Bhadohi",
            description="Dense hand-knotted New Zealand and regional wool carpet dyed in terracotta, ivory, and deep forest tones.",
            cultural_story=(
                "Often called the Carpet City of India, Bhadohi sustains vertical loom guilds where two or three weavers knot each "
                "pile row following graphed naksha talim charts."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Bhadohi Carpets (Durrie)",
                    "url": "https://odopup.in/en/product/carpet",
                }
            ],
        ),
        CraftDesign(
            design_id=24,
            craft_name="Bhadohi Carpet — Floral Trellis Silk-Blend Dhurrie",
            district="Bhadohi",
            description="Reversible flatweave cotton-and-silk dhurrie woven in warm oatmeal, antique gold, and burnt sienna bands.",
            cultural_story=(
                "Flatweave dhurries showcase disciplined warp tension and clean geometric-to-floral border transitions suited to Indian "
                "climates and courtyard homes."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Bhadohi Carpets (Durrie)",
                    "url": "https://odopup.in/en/product/carpet",
                }
            ],
        ),
        # Saharanpur — Saharanpur Wood Carving
        CraftDesign(
            design_id=25,
            craft_name="Saharanpur Wood Carving — Sheesham Vine-Carved Jharokha Wall Frame",
            district="Saharanpur",
            description="Seasoned Indian rosewood (sheesham) arched mirror frame deeply carved with angoori grapevine tendrils.",
            cultural_story=(
                "Saharanpur carvers work cured rosewood and walnut timber using curved gouges to layer botanical depth and arched "
                "jharokha brackets without synthetic veneers."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Saharanpur Wood Craft",
                    "url": "https://odopup.in/en/product/wood-craft",
                }
            ],
        ),
        CraftDesign(
            design_id=26,
            craft_name="Saharanpur Wood Carving — Angoori Fretwork Carved Jewellery Box",
            district="Saharanpur",
            description="Hand-carved sheesham keepsake chest featuring delicate lattice tarkashi-inspired brass wire accents.",
            cultural_story=(
                "Compact carved boxes pair Saharanpur's trademark vine relief with precision brass inlay and velvet-lined joinery "
                "passed between carpentry and engraving families."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Saharanpur Wood Craft",
                    "url": "https://odopup.in/en/product/wood-craft",
                }
            ],
        ),
    ]

    for design in extended_designs:
        await _ensure_record(session, CraftDesign, design.design_id, design)

    extended_artisans = [
        Artisan(
            artisan_id=4,
            public_id="44444444-4444-4444-8444-444444444404",
            name="Awadh Needlecraft Atelier",
            email="awadh.needlecraft.demo@example.com",
            password_hash=demo_hash,
            district="Lucknow",
            craft="Lucknow Chikankari",
            personal_story="Independent Chowk women's embroidery collective preserving traditional tepchi and shadow-work stitches.",
            credential_summary="Synthetic demo Lucknow chikankari artisan guild ID",
            verification_status=SellerVerificationStatus.APPROVED,
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Synthetic demo seller credentials reviewed",
        ),
        Artisan(
            artisan_id=5,
            public_id="55555555-5555-4555-8555-555555555505",
            name="Gomti Chikankari Guild",
            email="gomti.chikankari.demo@example.com",
            password_hash=demo_hash,
            district="Lucknow",
            craft="Lucknow Chikankari",
            personal_story="Lucknow craft workshop partnering with hand block printers and master karigars.",
            credential_summary="Synthetic demo Lucknow craft cluster registration",
            verification_status=SellerVerificationStatus.APPROVED,
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Synthetic demo seller credentials reviewed",
        ),
        Artisan(
            artisan_id=6,
            public_id="66666666-6666-4666-8666-666666666606",
            name="Pital Nagri Craftworks",
            email="pital.nagri.demo@example.com",
            password_hash=demo_hash,
            district="Moradabad",
            craft="Moradabad Brassware",
            personal_story="Third-generation Moradabad metalworking workshop crafting engraved urns and architectural lanterns.",
            credential_summary="Synthetic demo metalcraft cluster credential",
            verification_status=SellerVerificationStatus.APPROVED,
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Synthetic demo seller credentials reviewed",
        ),
        Artisan(
            artisan_id=7,
            public_id="77777777-7777-4777-8777-777777777707",
            name="Ramganga Brass Artisans",
            email="ramganga.brass.demo@example.com",
            password_hash=demo_hash,
            district="Moradabad",
            craft="Moradabad Brassware",
            personal_story="Family workshop in Moradabad dedicated to freehand nakshi engraving and enamel inlay.",
            credential_summary="Synthetic demo Moradabad artisan credential",
            verification_status=SellerVerificationStatus.APPROVED,
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Synthetic demo seller credentials reviewed",
        ),
        Artisan(
            artisan_id=8,
            public_id="88888888-8888-4888-8888-888888888808",
            name="Buland Glaze Ceramic Studio",
            email="buland.glaze.demo@example.com",
            password_hash=demo_hash,
            district="Khurja",
            craft="Khurja Pottery",
            personal_story="Independent ceramicist studio in Khurja firing hand-thrown stoneware and cobalt blueware.",
            credential_summary="Synthetic demo Khurja ceramic studio registration",
            verification_status=SellerVerificationStatus.APPROVED,
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Synthetic demo seller credentials reviewed",
        ),
        Artisan(
            artisan_id=9,
            public_id="99999999-9999-4999-8999-999999999909",
            name="Bhadohi Loom & Knot Guild",
            email="bhadohi.knot.demo@example.com",
            password_hash=demo_hash,
            district="Bhadohi",
            craft="Bhadohi Carpet",
            personal_story="Master carpet weavers in Bhadohi specializing in vegetable-dyed wool pile and reversible dhurries.",
            credential_summary="Synthetic demo Bhadohi carpet weaving credential",
            verification_status=SellerVerificationStatus.APPROVED,
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Synthetic demo seller credentials reviewed",
        ),
        Artisan(
            artisan_id=10,
            public_id="10101010-1010-4010-8010-101010101010",
            name="Shivalik Timber Carvers",
            email="shivalik.carvers.demo@example.com",
            password_hash=demo_hash,
            district="Saharanpur",
            craft="Saharanpur Wood Carving",
            personal_story="Saharanpur carpentry and wood-carving guild shaping seasoned sheesham panels and boxes.",
            credential_summary="Synthetic demo Saharanpur woodcraft credential",
            verification_status=SellerVerificationStatus.APPROVED,
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Synthetic demo seller credentials reviewed",
        ),
        Artisan(
            artisan_id=11,
            public_id="11111111-1111-4111-8111-111111111111",
            name="Ittr Gharana Kannauj",
            email="ittr.gharana.demo@example.com",
            password_hash=demo_hash,
            district="Kannauj",
            craft="Kannauj Attar",
            personal_story="Hereditary Kannauj perfumery collective running copper deg-bhapka stills for seasonal floral and clay distillations.",
            credential_summary="Synthetic demo Kannauj perfumery guild credential",
            verification_status=SellerVerificationStatus.APPROVED,
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Synthetic demo seller credentials reviewed",
        ),
    ]

    for artisan in extended_artisans:
        await _ensure_record(session, Artisan, artisan.artisan_id, artisan)

    await session.flush()

    def _offer(
        offer_id: int,
        artisan_id: int,
        design_id: int,
        title: str,
        material: str,
        price_inr: int,
        stock: int,
        reviewed: bool,
        evidence_summary: str,
    ) -> ProductOffer:
        return ProductOffer(
            offer_id=offer_id,
            artisan_id=artisan_id,
            design_id=design_id,
            title=title,
            material=material,
            price_inr=price_inr,
            stock=stock,
            image_url=None,
            evidence_summary=evidence_summary,
            product_evidence_status=(
                ProductEvidenceStatus.REVIEWED
                if reviewed
                else ProductEvidenceStatus.PENDING
            ),
            public_provenance_id=f"demo-{offer_id}",
            reviewed_at=now if reviewed else None,
            reviewer_id=settings.demo_admin_email if reviewed else None,
            review_reason=(
                "Demo evidence reviewed (not government certification)"
                if reviewed
                else None
            ),
        )

    extended_offers = [
        # Design 11: Katan Silk Jangla Banarasi Saree (2 comparable offers)
        _offer(104, 1, 11, "Katan Silk Jangla Banarasi Saree", "Pure Katan Mulberry Silk & Tested Zari", 6800, 3, True, "Demo loom photos and warp density details reviewed"),
        _offer(105, 2, 11, "Katan Silk Jangla Banarasi Saree", "Two-Ply Katan Silk & Gold Zari", 7400, 2, False, "Not yet reviewed"),
        # Design 12: Kadwa Floral Butidar Banarasi Saree (2 comparable offers)
        _offer(106, 2, 12, "Kadwa Floral Butidar Banarasi Saree", "Hand-Interlocked Kadwa Katan Silk", 8900, 2, True, "Demo kadwa reverse-selvedge inspection reviewed"),
        _offer(107, 1, 12, "Kadwa Floral Butidar Banarasi Saree", "Katan Silk with Antique Zari Butis", 8200, 0, False, "Not yet reviewed"),
        # Design 13: Tanchoi Zari Brocade Banarasi Saree (2 comparable offers)
        _offer(108, 1, 13, "Tanchoi Zari Brocade Banarasi Saree", "Fine Satin-Weave Tanchoi Silk", 5400, 4, False, "Not yet reviewed"),
        _offer(109, 2, 13, "Tanchoi Zari Brocade Banarasi Saree", "Silk Tanchoi with Resham Accent", 5900, 3, True, "Demo weave provenance photos reviewed"),
        # Design 14: Kora Organza Floral Zari Banarasi Saree (2 comparable offers)
        _offer(110, 2, 14, "Kora Organza Floral Zari Banarasi Saree", "Un-degummed Kora Silk Organza", 4600, 5, True, "Demo kora weave documentation reviewed"),
        _offer(111, 1, 14, "Kora Organza Floral Zari Banarasi Saree", "Sheer Kora Silk & Zari Temple Border", 4200, 6, False, "Not yet reviewed"),
        # Design 27: Khaddi Georgette Zari Banarasi Saree (2 comparable offers)
        _offer(133, 1, 27, "Khaddi Georgette Zari Banarasi Saree", "Twisted Khaddi Silk Georgette & Silver-Gold Zari", 6400, 4, True, "Demo khaddi warp twist and zari loom inspection reviewed"),
        _offer(134, 2, 27, "Khaddi Georgette Zari Banarasi Saree", "Handloom Khaddi Georgette with Zari Pallu", 6950, 2, False, "Not yet reviewed"),
        # Design 32: Kannauj Attar (2 comparable offers)
        _offer(203, 1, 32, "Kannauj Mitti & Rose Deg-Bhapka Attar", "Damask Rose Distillate in Sandalwood Base", 1650, 8, True, "Demo copper deg distillation batch log reviewed"),
        _offer(135, 11, 32, "Kannauj Traditional Ruh Gulab Attar", "Hand-Distilled Rose Attar in Aged Mysore Sandalwood Oil", 2100, 5, False, "Not yet reviewed"),
        # Design 15: Lucknow Chikankari — Shadow-Work Mulmul Kurta (2 comparable offers)
        _offer(112, 4, 15, "Shadow-Work Mulmul Kurta", "Hand-Spun Cotton Mulmul", 1850, 7, True, "Demo stitch sample documentation reviewed"),
        _offer(113, 5, 15, "Shadow-Work Mulmul Kurta", "Fine Ivory Voile Cotton", 2150, 4, False, "Not yet reviewed"),
        # Design 16: Lucknow Chikankari — Tepchi & Bakhiya Hand-Embroidered Saree (2 comparable offers)
        _offer(114, 5, 16, "Tepchi & Bakhiya Hand-Embroidered Saree", "Handloom Cotton & Mercerized Thread", 3900, 3, True, "Demo karigar block-print trace notes reviewed"),
        _offer(115, 4, 16, "Tepchi & Bakhiya Hand-Embroidered Saree", "Fine Mulmul Cotton", 3600, 5, False, "Not yet reviewed"),
        # Design 17: Lucknow Chikankari — Mukaish Embellished Chanderi Dupatta (2 comparable offers)
        _offer(116, 4, 17, "Mukaish Embellished Chanderi Dupatta", "Chanderi Silk-Cotton & Metallic Badla", 2600, 4, False, "Not yet reviewed"),
        _offer(117, 5, 17, "Mukaish Embellished Chanderi Dupatta", "Sheer Chanderi Silk & Silver-Tone Mukaish", 2950, 2, True, "Demo embellishment craft summary reviewed"),
        # Design 18: Moradabad Brassware — Nakshi Hand-Engraved Brass Aftaba Urn (2 comparable offers)
        _offer(118, 6, 18, "Nakshi Hand-Engraved Brass Aftaba Urn", "Heavy-Gauge Cast & Spun Brass", 3200, 4, True, "Demo engraving workshop records reviewed"),
        _offer(119, 7, 18, "Nakshi Hand-Engraved Brass Aftaba Urn", "Aged Antique-Finish Brass", 2950, 6, False, "Not yet reviewed"),
        # Design 19: Moradabad Brassware — Jaali Pierced Heritage Brass Lantern (2 comparable offers)
        _offer(120, 7, 19, "Jaali Pierced Heritage Brass Lantern", "Hand-Pierced Sheet Brass", 2100, 5, True, "Demo fretwork workshop inspection reviewed"),
        _offer(121, 6, 19, "Jaali Pierced Heritage Brass Lantern", "Brushed Solid Brass", 2350, 3, False, "Not yet reviewed"),
        # Design 20: Moradabad Brassware — Meenakari Floral Brass Serving Thali (2 comparable offers)
        _offer(122, 6, 20, "Meenakari Floral Brass Serving Thali", "Engraved Brass & Enamel Inlay", 1750, 8, False, "Not yet reviewed"),
        _offer(123, 7, 20, "Meenakari Floral Brass Serving Thali", "Thick-Rim Brass & Mineral Lacquer", 1950, 4, True, "Demo enamel workshop summary reviewed"),
        # Design 21: Khurja Pottery — Mughal Blue Floral Ceramic Teapot (2 comparable offers)
        _offer(124, 8, 21, "Mughal Blue Floral Ceramic Teapot", "High-Fired Glazed Stoneware", 1250, 9, True, "Demo kiln batch firing notes reviewed"),
        _offer(125, 6, 21, "Mughal Blue Floral Ceramic Teapot", "Hand-Painted Glazed Clayware", 1400, 5, False, "Not yet reviewed"),
        # Design 22: Khurja Pottery — Hand-Painted Glazed Heritage Vase (1 offer)
        _offer(126, 8, 22, "Hand-Painted Glazed Heritage Vase", "Crackle-Glaze Stoneware", 1600, 6, True, "Demo glaze material notes reviewed"),
        # Design 23: Bhadohi Carpet — Hand-Knotted Wool Persian Medallion Carpet (2 comparable offers)
        _offer(127, 9, 23, "Hand-Knotted Wool Persian Medallion Carpet", "Hand-Carded Wool on Cotton Warp", 14500, 2, True, "Demo loom knot-count ledger reviewed"),
        _offer(128, 2, 23, "Hand-Knotted Wool Persian Medallion Carpet", "Blended Wool & Natural Dye Pile", 15800, 1, False, "Not yet reviewed"),
        # Design 24: Bhadohi Carpet — Floral Trellis Silk-Blend Dhurrie (2 comparable offers)
        _offer(129, 9, 24, "Floral Trellis Silk-Blend Dhurrie", "Cotton & Mulberry Silk Flatweave", 4800, 4, True, "Demo flatweave loom documentation reviewed"),
        # Design 25: Saharanpur Wood Carving — Sheesham Vine-Carved Jharokha Wall Frame (2 comparable offers)
        _offer(130, 10, 25, "Sheesham Vine-Carved Jharokha Wall Frame", "Seasoned Indian Rosewood (Sheesham)", 3400, 3, True, "Demo timber seasoning & carving notes reviewed"),
        _offer(131, 7, 25, "Sheesham Vine-Carved Jharokha Wall Frame", "Hand-Waxed Sheesham Wood", 3150, 2, False, "Not yet reviewed"),
        # Design 26: Saharanpur Wood Carving — Angoori Fretwork Carved Jewellery Box (1 offer)
        _offer(132, 10, 26, "Angoori Fretwork Carved Jewellery Box", "Sheesham Timber & Brass Wire Inlay", 1450, 7, True, "Demo workshop joinery documentation reviewed"),
    ]

    for offer in extended_offers:
        await _ensure_record(session, ProductOffer, offer.offer_id, offer)

    await session.commit()

    design_count = (await session.exec(select(func.count(CraftDesign.design_id)))).one()
    artisan_count = (await session.exec(select(func.count(Artisan.artisan_id)))).one()
    offer_count = (await session.exec(select(func.count(ProductOffer.offer_id)))).one()
    return {
        "designs": int(design_count),
        "artisans": int(artisan_count),
        "offers": int(offer_count),
    }


async def seed_buy_sell_demo(session: AsyncSession) -> dict[str, int]:
    """
    Idempotently seed the focused 7-offer local buy/sell verification dataset
    across Banarasi Saree, Bhadohi Carpet, Kannauj Attar, and Moradabad Brassware.

    Preserves existing records, UUIDs, decremented stock counts, and consumer orders
    on re-runs without creating duplicates.
    """
    await seed_demo_data(session)

    now = utc_now()

    buy_sell_designs = [
        CraftDesign(
            design_id=31,
            craft_name="Bhadohi Carpet",
            district="Bhadohi",
            description=(
                "Hand-knotted wool carpet featuring traditional Persian-inspired medallion "
                "motifs woven on vertical looms in Bhadohi."
            ),
            cultural_story=(
                "Bhadohi's vertical-loom carpet clusters weave dense hand-knotted wool and "
                "silk-accented pile following charted naksha talim patterns."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Bhadohi Carpets (Durrie)",
                    "url": "https://odopup.in/en/product/carpet",
                }
            ],
        ),
        CraftDesign(
            design_id=32,
            craft_name="Kannauj Attar",
            district="Kannauj",
            description=(
                "Small-batch botanical perfume distilled over wood fires in copper deg stills "
                "and condensed into aged sandalwood base oil."
            ),
            cultural_story=(
                "Perfumers in Kannauj preserve the traditional hydro-distillation deg-bhapka "
                "method, capturing seasonal rose and monsoon earth aromatics without synthetic solvents."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Kannauj Perfume",
                    "url": "https://odopup.in/en/product/perfume",
                }
            ],
        ),
        CraftDesign(
            design_id=33,
            craft_name="Moradabad Brassware",
            district="Moradabad",
            description=(
                "Spun and hand-chiselled brass ceremonial urn engraved with freehand nakshi "
                "floral scrollwork from Moradabad workshops."
            ),
            cultural_story=(
                "Metalworkers along the Ramganga river shape heavy-gauge brass castings and "
                "sheets before chiselling intricate botanical patterns directly into the surface."
            ),
            source_references=[
                {
                    "title": "ODOP Uttar Pradesh - Moradabad Metal Craft",
                    "url": "https://odopup.in/en/product/metal-craft",
                }
            ],
        ),
    ]

    for design in buy_sell_designs:
        await _ensure_record(session, CraftDesign, design.design_id, design)

    await session.flush()

    buy_sell_offers = [
        ProductOffer(
            offer_id=201,
            artisan_id=1,
            design_id=31,
            title="Bhadohi Hand-Knotted Medallion Carpet",
            material="Hand-Carded Wool on Cotton Warp",
            price_inr=14500,
            stock=3,
            image_url=None,
            evidence_summary="Synthetic demo loom knot ledger and wool carding photos reviewed",
            product_evidence_status=ProductEvidenceStatus.REVIEWED,
            public_provenance_id="demo-201",
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Synthetic demo evidence reviewed (not government certification)",
        ),
        ProductOffer(
            offer_id=202,
            artisan_id=2,
            design_id=31,
            title="Bhadohi Combed Wool & Silk Border Carpet",
            material="Combed Wool & Mulberry Silk Accent",
            price_inr=16200,
            stock=0,
            image_url=None,
            evidence_summary="Not yet reviewed",
            product_evidence_status=ProductEvidenceStatus.PENDING,
            public_provenance_id="demo-202",
        ),
        ProductOffer(
            offer_id=203,
            artisan_id=1,
            design_id=32,
            title="Kannauj Mitti & Rose Deg-Bhapka Attar",
            material="Damask Rose Distillate in Sandalwood Base",
            price_inr=1650,
            stock=8,
            image_url=None,
            evidence_summary="Synthetic demo copper deg distillation batch log reviewed",
            product_evidence_status=ProductEvidenceStatus.REVIEWED,
            public_provenance_id="demo-203",
            reviewed_at=now,
            reviewer_id=settings.demo_admin_email,
            review_reason="Synthetic demo evidence reviewed (not government certification)",
        ),
        ProductOffer(
            offer_id=204,
            artisan_id=2,
            design_id=33,
            title="Moradabad Nakshi Hand-Engraved Brass Urn",
            material="Heavy-Gauge Spun & Chiselled Brass",
            price_inr=3200,
            stock=6,
            image_url=None,
            evidence_summary="Not yet reviewed",
            product_evidence_status=ProductEvidenceStatus.PENDING,
            public_provenance_id="demo-204",
        ),
    ]

    for offer in buy_sell_offers:
        await _ensure_record(session, ProductOffer, offer.offer_id, offer)

    await session.commit()

    design_count = (await session.exec(select(func.count(CraftDesign.design_id)))).one()
    artisan_count = (await session.exec(select(func.count(Artisan.artisan_id)))).one()
    offer_count = (await session.exec(select(func.count(ProductOffer.offer_id)))).one()
    consumer_count = (await session.exec(select(func.count(Consumer.consumer_id)))).one()
    return {
        "designs": int(design_count),
        "artisans": int(artisan_count),
        "offers": int(offer_count),
        "consumers": int(consumer_count),
    }


async def _run_seed_cli(use_rich: bool = False) -> None:
    from app.database import async_session_factory, init_db

    await init_db()
    async with async_session_factory() as session:
        if use_rich:
            summary = await seed_rich_odop_demo(session)
            print(f"Seeded rich ODOP demo catalog: {summary}")
        else:
            summary = await seed_buy_sell_demo(session)
            print(f"Seeded 7-offer local buy/sell demo dataset: {summary}")


if __name__ == "__main__":
    import sys

    asyncio.run(_run_seed_cli(use_rich="--rich" in sys.argv[1:]))
