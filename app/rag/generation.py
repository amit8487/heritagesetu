import re

import adaption
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.config import settings
from app.models import (
    Artisan,
    CraftDesign,
    ProductOffer,
    SellerVerificationStatus,
)
from app.rag.retrieval import RetrievedChunk, retrieve_passages
from app.schemas.guide import (
    GuideAskRequest,
    GuideAskResponse,
    GuideMatchedOffer,
    GuideSource,
)

GUIDE_DISCLAIMER = (
    "Cultural and Geographical Indication (GI) background describes regional craft heritage "
    "only and does not authenticate or certify any individual product offer. "
    "Reviewed demo evidence is synthetic, not a government certification."
)

_PRICE_CAP_RE = re.compile(
    r"(?:under|below|less\s+than|within|max(?:imum)?|up\s*to|upto|<=)\s*"
    r"(?:₹|rs\.?|inr)?\s*(\d[\d,]*)",
    re.IGNORECASE,
)

_CERTIFICATION_KEYWORDS = (
    "authentic",
    "authenticity",
    "certified",
    "certify",
    "certification",
    "genuine",
    "verified",
    "verify",
    "original",
    "real",
    "guarantee",
    "prove",
)

_OFFER_QUERY_RE = re.compile(
    r"(?:₹|\b(?:offer|offers|price|rs\.?|inr|under|below|stock|buy|seller|ravi|sharma)\b)",
    re.IGNORECASE,
)


def extract_price_cap(question: str) -> int | None:
    """Extract an optional whole-INR upper price cap from natural language."""
    match = _PRICE_CAP_RE.search(question)
    if not match:
        return None
    raw_digits = match.group(1).replace(",", "")
    try:
        value = int(raw_digits)
        return value if value >= 0 else None
    except ValueError:
        return None


def _is_certification_question(question: str) -> bool:
    lowered = question.lower()
    return any(keyword in lowered for keyword in _CERTIFICATION_KEYWORDS)


def _is_offer_focused_question(question: str, payload: GuideAskRequest) -> bool:
    if payload.offer_ids or payload.design_id is not None or payload.max_price_inr is not None:
        return True
    if extract_price_cap(question) is not None:
        return True
    return bool(_OFFER_QUERY_RE.search(question))


async def _fetch_grounded_offers(
    session: AsyncSession,
    payload: GuideAskRequest,
    effective_max_price: int | None,
) -> list[GuideMatchedOffer]:
    """Query SQL directly for public (approved seller) offer facts."""
    stmt = (
        select(ProductOffer, Artisan, CraftDesign)
        .join(Artisan, ProductOffer.artisan_id == Artisan.artisan_id)
        .join(CraftDesign, ProductOffer.design_id == CraftDesign.design_id)
        .where(Artisan.verification_status == SellerVerificationStatus.APPROVED)
        .order_by(ProductOffer.offer_id)
    )
    if payload.offer_ids:
        stmt = stmt.where(ProductOffer.offer_id.in_(payload.offer_ids))
    if payload.design_id is not None:
        stmt = stmt.where(ProductOffer.design_id == payload.design_id)
    if effective_max_price is not None:
        stmt = stmt.where(ProductOffer.price_inr <= effective_max_price)

    rows = (await session.exec(stmt)).all()
    return [
        GuideMatchedOffer(
            offer_id=offer.offer_id,
            artisan_name=artisan.name,
            craft_name=design.craft_name,
            title=offer.title,
            price_inr=offer.price_inr,
            stock=offer.stock,
            seller_status=artisan.verification_status,
            product_evidence_status=offer.product_evidence_status,
            provenance_url=f"/verify/{offer.public_provenance_id}",
        )
        for offer, artisan, design in rows
    ]


def _format_offer_line(offer: GuideMatchedOffer) -> str:
    return (
        f"Offer {offer.offer_id} ({offer.artisan_name}, {offer.craft_name}): "
        f"₹{offer.price_inr} INR, stock={offer.stock}, "
        f"seller_status={offer.seller_status.value}, "
        f"product_evidence_status={offer.product_evidence_status.value}, "
        f"provenance={offer.provenance_url}"
    )


def _build_extractive_fallback(
    question: str,
    chunks: list[RetrievedChunk],
    offers: list[GuideMatchedOffer],
    is_cert_question: bool,
    effective_max_price: int | None,
) -> str:
    """Build a deterministic grounded response without calling an external LLM."""
    parts: list[str] = []

    if is_cert_question:
        parts.append(
            "Regional Geographical Indication (GI) or cultural documentation cannot "
            "authenticate or certify any individual product offer as genuine."
        )

    if not chunks and not offers:
        return (
            "Insufficient evidence: I do not have curated cultural sources or matching "
            "approved marketplace offers in HeritageSetu to answer that question reliably."
        )

    if offers:
        header = "SQL marketplace records"
        if effective_max_price is not None:
            header = f"SQL marketplace offers at or under ₹{effective_max_price} INR"
        offer_lines = "; ".join(_format_offer_line(offer) for offer in offers)
        parts.append(f"{header}: {offer_lines}.")
    elif _is_offer_focused_question(question, GuideAskRequest(question=question)):
        parts.append(
            "No matching public offers from approved sellers were found in SQL for those criteria."
        )

    if chunks:
        cultural_snippets = " ".join(
            f"[{chunk.title}] {chunk.excerpt}" for chunk in chunks[:2]
        )
        parts.append(f"Cultural heritage context: {cultural_snippets}")

    return " ".join(parts)


async def _try_adaption_llm(
    question: str,
    chunks: list[RetrievedChunk],
    offers: list[GuideMatchedOffer],
    is_cert_question: bool,
) -> str | None:
    """Call Adaption AsyncClient only when explicitly enabled and configured."""
    if not (settings.enable_external_llm and settings.adaption_api_key.strip()):
        return None

    context_blocks: list[str] = []
    if offers:
        context_blocks.append(
            "LIVE SQL OFFERS (authoritative):\n"
            + "\n".join(f"- {_format_offer_line(o)}" for o in offers)
        )
    if chunks:
        context_blocks.append(
            "CURATED CULTURAL SOURCES:\n"
            + "\n".join(f"- {c.title} ({c.url}): {c.excerpt}" for c in chunks)
        )

    system_prompt = (
        "You are HeritageSetu's grounded cultural guide. Answer ONLY from the provided "
        "SQL offers and curated cultural sources. Never invent prices, stock, or verification "
        "statuses. Never certify or claim an individual product is authentic based on GI status. "
        "If evidence is insufficient, say so plainly."
    )
    user_prompt = (
        f"Question: {question}\n\n"
        f"Certification intent detected: {is_cert_question}\n\n"
        + "\n\n".join(context_blocks)
    )

    client = adaption.AsyncAdaption(api_key=settings.adaption_api_key)
    try:
        completion = await client.chat.completions.create(
            model=settings.adaption_model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.0,
        )
        content = completion.choices[0].message.content
        if isinstance(content, str) and content.strip():
            return content.strip()
        return None
    except Exception:
        return None
    finally:
        await client.close()


async def generate_guide_response(
    session: AsyncSession,
    payload: GuideAskRequest,
) -> GuideAskResponse:
    """Combine deterministic cultural retrieval, SQL offer facts, and safe generation."""
    question = payload.question.strip()
    is_cert_question = _is_certification_question(question)
    effective_max_price = (
        payload.max_price_inr
        if payload.max_price_inr is not None
        else extract_price_cap(question)
    )

    should_query_offers = _is_offer_focused_question(question, payload)
    matched_offers = (
        await _fetch_grounded_offers(session, payload, effective_max_price)
        if should_query_offers
        else []
    )

    retrieval_query = question
    if matched_offers and not any(
        term in question.lower() for term in ("banarasi", "varanasi", "saree", "gi")
    ):
        craft_names = " ".join({offer.craft_name for offer in matched_offers})
        retrieval_query = f"{question} {craft_names}"

    chunks = retrieve_passages(retrieval_query)

    # Refuse empty-context external calls so out-of-scope prompts never hallucinate.
    llm_answer: str | None = None
    if chunks or matched_offers:
        llm_answer = await _try_adaption_llm(
            question=question,
            chunks=chunks,
            offers=matched_offers,
            is_cert_question=is_cert_question,
        )

    if llm_answer is not None:
        used_fallback = False
        answer = llm_answer
        if is_cert_question and "not" not in llm_answer.lower():
            answer = (
                "Note: GI heritage status does not certify or authenticate individual offers. "
                + llm_answer
            )
    else:
        used_fallback = True
        answer = _build_extractive_fallback(
            question=question,
            chunks=chunks,
            offers=matched_offers,
            is_cert_question=is_cert_question,
            effective_max_price=effective_max_price,
        )

    sources = [
        GuideSource(title=chunk.title, url=chunk.url, excerpt=chunk.excerpt)
        for chunk in chunks
    ]
    return GuideAskResponse(
        answer=answer,
        sources=sources,
        matched_offers=matched_offers,
        used_fallback=used_fallback,
        disclaimer=GUIDE_DISCLAIMER,
    )
