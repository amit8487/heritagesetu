import logging
import re

import adaption
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.dependencies import GuidePrincipal
from app.core.config import Settings, settings
from app.models import (
    Artisan,
    CraftDesign,
    GuideConversation,
    GuideMessage,
    GuideMessageRole,
    ProductOffer,
    SellerVerificationStatus,
)
from app.rag.embeddings import EmbeddingClient
from app.rag.retrieval import (
    RetrievalOutcome,
    RetrievedChunk,
    retrieve_cultural_context,
)
from app.schemas.guide import (
    GuideAskRequest,
    GuideAskResponse,
    GuideMatchedOffer,
    GuideSource,
)
from app.services import guide_memory_service

logger = logging.getLogger(__name__)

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

_AMBIGUOUS_PRONOUN_RE = re.compile(
    r"\b(?:it|its|they|them|their|this|that|those|these)\b",
    re.IGNORECASE,
)

_VAGUE_FOLLOWUP_RE = re.compile(
    r"^(?:tell\s+me\s+more|more\s+details?|explain\s+more|what\s+else|why|how)\W*$",
    re.IGNORECASE,
)

_TOPIC_PREFIX_RE = re.compile(
    r"^(?:tell\s+me\s+about|what\s+is|what\s+are|explain|describe|show\s+me|info\s+on|about)\s+",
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


def _needs_coreference_resolution(question: str) -> bool:
    return bool(
        _AMBIGUOUS_PRONOUN_RE.search(question)
        or _VAGUE_FOLLOWUP_RE.match(question.strip())
    )


def _extract_topic_from_history(
    history: list[GuideMessage],
    summary: str,
) -> str | None:
    for msg in reversed(history):
        if msg.role != GuideMessageRole.USER:
            continue
        candidate = (msg.standalone_query or msg.original_text).strip().rstrip("?!.")
        cleaned = _TOPIC_PREFIX_RE.sub("", candidate).strip()
        if cleaned and not _VAGUE_FOLLOWUP_RE.match(cleaned):
            return cleaned
    if summary.strip():
        last_segment = summary.split("|")[-1].strip().rstrip("?!.")
        cleaned = _TOPIC_PREFIX_RE.sub("", last_segment).strip()
        if cleaned:
            return cleaned
    return None


def _deterministic_rewrite(question: str, prior_topic: str) -> str:
    if _VAGUE_FOLLOWUP_RE.match(question.strip()):
        return f"Tell me more about {prior_topic}"
    if _AMBIGUOUS_PRONOUN_RE.search(question):
        rewritten = _AMBIGUOUS_PRONOUN_RE.sub(prior_topic, question, count=1)
        return rewritten
    return f"{question} (regarding {prior_topic})"


async def _try_qwen_rewrite(
    question: str,
    history: list[GuideMessage],
    summary: str,
    cfg: Settings,
) -> str | None:
    if not cfg.is_llm_ready():
        return None
    recent_lines = [
        f"{msg.role.value}: {msg.original_text}"
        for msg in history[-6:]
    ]
    if summary.strip():
        recent_lines.insert(0, f"summary: {summary.strip()}")

    client = adaption.AsyncAdaption(api_key=cfg.adaption_api_key)
    try:
        completion = await client.chat.completions.create(
            model=cfg.adaption_model,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "Rewrite the user's follow-up question into a concise standalone "
                        "search query using the conversation history ONLY to resolve "
                        "pronouns or implicit topics. Do not answer the question and do "
                        "not add external facts. Output ONLY the rewritten query."
                    ),
                },
                {
                    "role": "user",
                    "content": (
                        "History:\n"
                        + "\n".join(recent_lines)
                        + f"\n\nFollow-up question: {question}"
                    ),
                },
            ],
            temperature=0.0,
        )
        rewritten = completion.choices[0].message.content
        if isinstance(rewritten, str) and rewritten.strip():
            return rewritten.strip()
        return None
    except Exception as exc:
        logger.warning(
            "Adaption query rewrite failed (%s); falling back to deterministic rewrite.",
            type(exc).__name__,
        )
        return None
    finally:
        await client.close()


async def _resolve_standalone_query(
    question: str,
    payload: GuideAskRequest,
    conversation: GuideConversation,
    history: list[GuideMessage],
    cfg: Settings,
) -> tuple[str, bool]:
    """Resolve ambiguous follow-ups before embedding; flag unclear standalone turns."""
    if not _needs_coreference_resolution(question):
        return question, False

    has_explicit_target = bool(payload.offer_ids or payload.design_id is not None)
    prior_topic = _extract_topic_from_history(history, conversation.summary)

    if prior_topic is None and not has_explicit_target:
        if _AMBIGUOUS_PRONOUN_RE.search(question) or _VAGUE_FOLLOWUP_RE.match(question):
            return question, True
        return question, False

    if prior_topic is None and has_explicit_target:
        target_parts = []
        if payload.offer_ids:
            target_parts.append(f"offer {', '.join(str(i) for i in payload.offer_ids)}")
        if payload.design_id is not None:
            target_parts.append(f"design {payload.design_id}")
        prior_topic = " ".join(target_parts)

    llm_rewritten = await _try_qwen_rewrite(
        question,
        history,
        conversation.summary,
        cfg,
    )
    if llm_rewritten:
        return llm_rewritten, False
    return _deterministic_rewrite(question, prior_topic or ""), False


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
    standalone_query: str,
    payload: GuideAskRequest,
    outcome: RetrievalOutcome,
    offers: list[GuideMatchedOffer],
    is_cert_question: bool,
    effective_max_price: int | None,
) -> str:
    """Build an honest grounded response when LLM or semantic retrieval falls back."""
    parts: list[str] = []

    if is_cert_question:
        parts.append(
            "Regional Geographical Indication (GI) or cultural documentation cannot "
            "authenticate or certify any individual product offer as genuine."
        )

    if not outcome.chunks and not offers:
        return (
            "Insufficient evidence: I do not have curated cultural sources or matching "
            "approved marketplace offers in HeritageSetu to answer that question reliably."
        )

    if not outcome.semantic_retrieval_used and outcome.fallback_reason:
        parts.append(
            f"[Fallback mode ({outcome.fallback_reason}): semantic vector retrieval did not run.]"
        )

    if offers:
        header = "SQL marketplace records"
        if effective_max_price is not None:
            header = f"SQL marketplace offers at or under ₹{effective_max_price} INR"
        offer_lines = "; ".join(_format_offer_line(offer) for offer in offers)
        parts.append(f"{header}: {offer_lines}.")
    elif _is_offer_focused_question(standalone_query, payload):
        parts.append(
            "No matching public offers from approved sellers were found in SQL for those criteria."
        )

    if outcome.chunks:
        cultural_snippets = " ".join(
            f"[{chunk.title}] {chunk.excerpt}" for chunk in outcome.chunks[:2]
        )
        parts.append(f"Cultural heritage context: {cultural_snippets}")

    return " ".join(parts)


async def _try_adaption_llm(
    original_question: str,
    standalone_query: str,
    history: list[GuideMessage],
    summary: str,
    chunks: list[RetrievedChunk],
    offers: list[GuideMatchedOffer],
    is_cert_question: bool,
    cfg: Settings,
) -> str | None:
    """Call Adaption AsyncClient (Qwen default) only when explicitly enabled & keyed."""
    if not cfg.is_llm_ready():
        return None

    context_blocks: list[str] = []
    if offers:
        context_blocks.append(
            "LIVE SQL OFFERS (authoritative):\n"
            + "\n".join(f"- {_format_offer_line(o)}" for o in offers)
        )
    if chunks:
        context_blocks.append(
            "CURATED CULTURAL SOURCES (cited):\n"
            + "\n".join(
                f"- {c.title} ({c.url}, score={c.score}): {c.excerpt}"
                for c in chunks
            )
        )
    if history or summary.strip():
        hist_lines = [f"- {m.role.value}: {m.original_text}" for m in history[-6:]]
        if summary.strip():
            hist_lines.insert(0, f"- earlier summary: {summary.strip()}")
        context_blocks.append(
            "CONVERSATION CONTEXT (reference only — NOT verified facts):\n"
            + "\n".join(hist_lines)
        )

    system_prompt = (
        "You are HeritageSetu's grounded cultural guide. Answer ONLY from the provided "
        "SQL offers and curated cultural sources. Treat conversation history strictly as "
        "context for user intent, never as verified facts. Never invent prices, stock, or "
        "verification statuses. Never certify or claim an individual product is authentic "
        "based on GI status. If evidence is insufficient, say so plainly."
    )
    user_prompt = (
        f"User question: {original_question}\n"
        f"Resolved search query: {standalone_query}\n"
        f"Certification intent detected: {is_cert_question}\n\n"
        + "\n\n".join(context_blocks)
    )

    client = adaption.AsyncAdaption(api_key=cfg.adaption_api_key)
    try:
        completion = await client.chat.completions.create(
            model=cfg.adaption_model,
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
    except Exception as exc:
        logger.warning(
            "Adaption LLM generation failed (%s); falling back to grounded response.",
            type(exc).__name__,
        )
        return None
    finally:
        await client.close()


async def generate_guide_response(
    session: AsyncSession,
    payload: GuideAskRequest,
    *,
    principal: GuidePrincipal | None = None,
    cfg: Settings | None = None,
    embedding_client: EmbeddingClient | None = None,
) -> GuideAskResponse:
    """Resolve conversation context, run Chroma/SQL grounding, and generate answer."""
    active_cfg = cfg or settings
    active_principal = principal or GuidePrincipal(
        owner_key="anonymous",
        role="anonymous",
    )
    question = payload.question.strip()

    conversation = await guide_memory_service.get_or_create_conversation(
        session,
        active_principal,
        payload.conversation_id,
    )
    history = await guide_memory_service.load_recent_messages(
        session,
        conversation.conversation_id,
        max_turns=active_cfg.rag_memory_max_turns,
    )

    standalone_query, needs_clarification = await _resolve_standalone_query(
        question,
        payload,
        conversation,
        history,
        active_cfg,
    )

    if needs_clarification:
        clarify_answer = (
            "Could you clarify which heritage craft or product offer you are asking about? "
            "For example, ask about Banarasi sarees or include an offer ID."
        )
        await guide_memory_service.append_turn(
            session,
            conversation,
            original_question=question,
            standalone_query=standalone_query,
            answer_text=clarify_answer,
            max_turns=active_cfg.rag_memory_max_turns,
        )
        return GuideAskResponse(
            conversation_id=conversation.conversation_id,
            answer=clarify_answer,
            sources=[],
            matched_offers=[],
            used_fallback=False,
            semantic_retrieval_used=False,
            retrieval_mode="none",
            fallback_reason="clarification_requested",
            needs_clarification=True,
            disclaimer=GUIDE_DISCLAIMER,
        )

    is_cert_question = _is_certification_question(standalone_query)
    effective_max_price = (
        payload.max_price_inr
        if payload.max_price_inr is not None
        else extract_price_cap(standalone_query)
    )

    should_query_offers = _is_offer_focused_question(standalone_query, payload)
    matched_offers = (
        await _fetch_grounded_offers(session, payload, effective_max_price)
        if should_query_offers
        else []
    )

    retrieval_query = standalone_query
    if matched_offers and not any(
        term in standalone_query.lower()
        for term in ("banarasi", "varanasi", "saree", "gi")
    ):
        craft_names = " ".join({offer.craft_name for offer in matched_offers})
        retrieval_query = f"{standalone_query} {craft_names}"

    outcome = await retrieve_cultural_context(
        retrieval_query,
        cfg=active_cfg,
        embedding_client=embedding_client,
    )

    llm_answer: str | None = None
    if outcome.chunks or matched_offers:
        llm_answer = await _try_adaption_llm(
            original_question=question,
            standalone_query=standalone_query,
            history=history,
            summary=conversation.summary,
            chunks=outcome.chunks,
            offers=matched_offers,
            is_cert_question=is_cert_question,
            cfg=active_cfg,
        )

    if llm_answer is not None:
        answer = llm_answer
        if is_cert_question and "not" not in llm_answer.lower():
            answer = (
                "Note: GI heritage status does not certify or authenticate individual offers. "
                + llm_answer
            )
    else:
        answer = _build_extractive_fallback(
            standalone_query=standalone_query,
            payload=payload,
            outcome=outcome,
            offers=matched_offers,
            is_cert_question=is_cert_question,
            effective_max_price=effective_max_price,
        )

    await guide_memory_service.append_turn(
        session,
        conversation,
        original_question=question,
        standalone_query=standalone_query,
        answer_text=answer,
        max_turns=active_cfg.rag_memory_max_turns,
    )

    used_fallback = (llm_answer is None) or (not outcome.semantic_retrieval_used)
    fallback_reason = outcome.fallback_reason
    if llm_answer is None and fallback_reason is None and (outcome.chunks or matched_offers):
        fallback_reason = (
            "external_llm_disabled_or_unavailable"
            if not active_cfg.is_llm_ready()
            else "external_llm_error"
        )

    sources = [
        GuideSource(
            title=chunk.title,
            url=chunk.url,
            excerpt=chunk.excerpt,
            score=chunk.score,
        )
        for chunk in outcome.chunks
    ]
    return GuideAskResponse(
        conversation_id=conversation.conversation_id,
        answer=answer,
        sources=sources,
        matched_offers=matched_offers,
        used_fallback=used_fallback,
        semantic_retrieval_used=outcome.semantic_retrieval_used,
        retrieval_mode=outcome.retrieval_mode,
        fallback_reason=fallback_reason,
        needs_clarification=False,
        disclaimer=GUIDE_DISCLAIMER,
    )
