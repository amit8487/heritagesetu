import math
import re
from dataclasses import dataclass

from langchain_text_splitters import RecursiveCharacterTextSplitter

_TOKEN_RE = re.compile(r"[a-z0-9]+")

_STOPWORDS = frozenset(
    {
        "a",
        "an",
        "and",
        "are",
        "as",
        "at",
        "be",
        "by",
        "can",
        "do",
        "does",
        "for",
        "from",
        "how",
        "i",
        "in",
        "is",
        "it",
        "me",
        "my",
        "of",
        "on",
        "or",
        "tell",
        "that",
        "the",
        "this",
        "to",
        "was",
        "what",
        "when",
        "where",
        "which",
        "who",
        "why",
        "with",
        "you",
        "your",
    }
)


@dataclass(frozen=True)
class CulturalPassage:
    """Curated authoritative heritage passage with real source attribution."""

    title: str
    url: str
    content: str


@dataclass(frozen=True)
class RetrievedChunk:
    """Scored chunk returned by deterministic cultural retrieval."""

    title: str
    url: str
    excerpt: str
    score: float


CURATED_PASSAGES: tuple[CulturalPassage, ...] = (
    CulturalPassage(
        title="Geographical Indications Registry - Application No. 99 (Banaras Brocades and Sarees)",
        url="https://search.ipindia.gov.in/GIRPublic/Application/Details/99",
        content=(
            "Banaras Brocades and Sarees is registered under Geographical Indication (GI) "
            "Application No. 99 in India, covering handwoven silk brocades and sarees "
            "originating from Varanasi and neighboring districts in Uttar Pradesh. "
            "The craft is renowned for fine silk weaving, gold and silver zari motifs, "
            "and traditional pit-loom techniques. Important: GI registration recognizes the "
            "regional craft category and geographical heritage; it does NOT authenticate, "
            "certify, or verify any individual product listing or seller offer on its own."
        ),
    ),
    CulturalPassage(
        title="District Varanasi Official Portal - Banarasi Saree (One District One Product)",
        url="https://varanasi.nic.in/en/one-district-one-product/",
        content=(
            "Under Uttar Pradesh's One District One Product (ODOP) initiative, Varanasi is "
            "recognized for the Banarasi Silk Saree craft. Traditional weavers in Varanasi "
            "produce Katan silk, Organza (Kora) with zari and silk, Georgette, and Shattir "
            "varieties featuring Mughal-inspired floral jal, bel, shikargah, and jangla motifs. "
            "Cultural heritage documentation describes weaving traditions and regional identity "
            "and does not replace product-level evidence verification."
        ),
    ),
    CulturalPassage(
        title="One District One Product Uttar Pradesh - Varanasi Banarasi Silk Saree",
        url="https://odopup.in/en/product/banarasi-saree",
        content=(
            "The ODOP Uttar Pradesh portal highlights Varanasi's Banarasi Saree cluster as "
            "a flagship handloom heritage sector supporting artisan weavers, design training, "
            "and market access. Buyers comparing Banarasi saree offers should review both "
            "cultural origin context and each offer's independent SQL product evidence status."
        ),
    ),
    CulturalPassage(
        title="One District One Product Uttar Pradesh - Regional Craft Directory",
        url="https://odopup.in/en",
        content=(
            "Uttar Pradesh's One District One Product (ODOP) program documents district-level "
            "craft specialties across the state, including Varanasi Banarasi Silk Sarees, "
            "Lucknow Chikankari embroidery, Moradabad Metal Craft, and Bhadohi Handmade Carpets. "
            "Regional craft classification provides provenance context only and never certifies "
            "individual merchant inventory."
        ),
    ),
)


def _tokenize(text: str) -> list[str]:
    tokens = _TOKEN_RE.findall(text.lower())
    return [tok for tok in tokens if tok not in _STOPWORDS and len(tok) > 1]


def _build_chunks() -> list[tuple[CulturalPassage, str, set[str]]]:
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=450,
        chunk_overlap=60,
    )
    chunks: list[tuple[CulturalPassage, str, set[str]]] = []
    for passage in CURATED_PASSAGES:
        for part in splitter.split_text(passage.content):
            token_set = set(_tokenize(f"{passage.title} {part}"))
            chunks.append((passage, part.strip(), token_set))
    return chunks


_INDEXED_CHUNKS = _build_chunks()


def _compute_idf() -> dict[str, float]:
    doc_freq: dict[str, int] = {}
    total_docs = len(_INDEXED_CHUNKS)
    for _, _, token_set in _INDEXED_CHUNKS:
        for token in token_set:
            doc_freq[token] = doc_freq.get(token, 0) + 1
    return {
        token: math.log((1 + total_docs) / (1 + freq)) + 1.0
        for token, freq in doc_freq.items()
    }


_IDF_MAP = _compute_idf()


def retrieve_passages(
    query: str,
    top_k: int = 3,
    min_score: float = 0.08,
) -> list[RetrievedChunk]:
    """Deterministically retrieve top cultural chunks using TF-IDF token overlap."""
    query_tokens = set(_tokenize(query))
    if not query_tokens:
        return []

    query_weight_sum = sum(_IDF_MAP.get(tok, 1.0) for tok in query_tokens)
    scored: list[RetrievedChunk] = []

    for passage, excerpt, chunk_tokens in _INDEXED_CHUNKS:
        overlap = query_tokens & chunk_tokens
        if not overlap:
            continue
        matched_weight = sum(_IDF_MAP.get(tok, 1.0) for tok in overlap)
        score = matched_weight / max(query_weight_sum, 1.0)
        if score >= min_score:
            scored.append(
                RetrievedChunk(
                    title=passage.title,
                    url=passage.url,
                    excerpt=excerpt,
                    score=round(score, 4),
                )
            )

    scored.sort(key=lambda item: item.score, reverse=True)

    deduped: list[RetrievedChunk] = []
    seen_urls: set[str] = set()
    for chunk in scored:
        if chunk.url in seen_urls:
            continue
        seen_urls.add(chunk.url)
        deduped.append(chunk)
        if len(deduped) >= top_k:
            break
    return deduped
