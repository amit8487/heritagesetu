import { apiClient, ApiError } from '../../../services/apiClient.js'

function parseOpaqueProvenanceRoute(provenanceUrl) {
  if (typeof provenanceUrl !== 'string') return null
  const trimmed = provenanceUrl.trim()
  const match = trimmed.match(/^\/?verify\/([^/?#]+)/i)
  if (match?.[1]) {
    try {
      return `/verify/${encodeURIComponent(decodeURIComponent(match[1]))}`
    } catch {
      return `/verify/${encodeURIComponent(match[1])}`
    }
  }
  return trimmed.startsWith('/verify/') ? trimmed : null
}

function normalizeOptionalMetadata(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function normalizeGuideSource(raw) {
  if (!raw || typeof raw !== 'object') return null
  const title = typeof raw.title === 'string' ? raw.title.trim() : ''
  const url = typeof raw.url === 'string' ? raw.url.trim() : ''
  const excerpt = typeof raw.excerpt === 'string' ? raw.excerpt.trim() : ''
  if (!title && !excerpt) return null

  return {
    title: title || 'Cultural Source',
    url: url || null,
    excerpt,
    craft: normalizeOptionalMetadata(raw.craft || raw.craft_name),
    district: normalizeOptionalMetadata(raw.district),
    score:
      typeof raw.score === 'number' && Number.isFinite(raw.score)
        ? raw.score
        : null,
  }
}

/**
 * Deduplicate identical repeated source chunks within the same assistant turn
 * (matching title + whitespace-normalized excerpt) while preserving distinct chunks.
 */
export function deduplicateGuideSources(sources) {
  if (!Array.isArray(sources) || sources.length === 0) return []

  const deduped = []
  const keyToIndex = new Map()

  for (const source of sources) {
    if (!source || typeof source !== 'object') continue

    const normalizedTitle = String(source.title ?? '')
      .trim()
      .toLowerCase()
    const normalizedExcerpt = String(source.excerpt ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase()

    const dedupeKey = `${normalizedTitle}||${normalizedExcerpt}`
    const existingIndex = keyToIndex.get(dedupeKey)

    if (existingIndex === undefined) {
      keyToIndex.set(dedupeKey, deduped.length)
      deduped.push(source)
    } else {
      const existing = deduped[existingIndex]
      const incomingScore =
        typeof source.score === 'number' ? source.score : -Infinity
      const existingScore =
        typeof existing.score === 'number' ? existing.score : -Infinity
      if (incomingScore > existingScore) {
        deduped[existingIndex] = source
      }
    }
  }

  return deduped
}

function normalizeMatchedOffer(raw) {
  if (
    !raw ||
    typeof raw !== 'object' ||
    raw.offer_id === undefined ||
    raw.offer_id === null
  ) {
    return null
  }

  return {
    offer_id: raw.offer_id,
    artisan_name:
      typeof raw.artisan_name === 'string' && raw.artisan_name.trim()
        ? raw.artisan_name.trim()
        : 'Listed Artisan',
    craft_name:
      typeof raw.craft_name === 'string' && raw.craft_name.trim()
        ? raw.craft_name.trim()
        : '',
    title:
      typeof raw.title === 'string' && raw.title.trim()
        ? raw.title.trim()
        : raw.craft_name || `Offer #${raw.offer_id}`,
    price_inr:
      typeof raw.price_inr === 'number' && Number.isFinite(raw.price_inr)
        ? raw.price_inr
        : null,
    stock:
      typeof raw.stock === 'number' && Number.isFinite(raw.stock)
        ? raw.stock
        : null,
    seller_status:
      typeof raw.seller_status === 'string' && raw.seller_status.trim()
        ? raw.seller_status.trim().toLowerCase()
        : 'pending',
    product_evidence_status:
      typeof raw.product_evidence_status === 'string' &&
      raw.product_evidence_status.trim()
        ? raw.product_evidence_status.trim().toLowerCase()
        : 'pending',
    provenance_url: parseOpaqueProvenanceRoute(raw.provenance_url),
  }
}

export const GUIDE_MAX_QUESTION_LENGTH = 1000

/**
 * Send a cultural or marketplace question to POST /guide/ask.
 * Strictly respects GuideAskRequest (`extra="forbid"`) and propagates errors honestly.
 */
export async function askCulturalGuide({
  question,
  conversationId = null,
  offerIds,
  designId,
  maxPriceInr,
  signal,
} = {}) {
  const cleanedQuestion = typeof question === 'string' ? question.trim() : ''
  if (!cleanedQuestion) {
    throw new ApiError({
      message: 'Please enter a question before asking the Cultural Guide.',
      status: 422,
      code: 'VALIDATION_ERROR',
    })
  }
  if (cleanedQuestion.length > GUIDE_MAX_QUESTION_LENGTH) {
    throw new ApiError({
      message: `Questions must be ${GUIDE_MAX_QUESTION_LENGTH} characters or fewer.`,
      status: 422,
      code: 'VALIDATION_ERROR',
    })
  }

  const payload = {
    question: cleanedQuestion,
  }

  if (typeof conversationId === 'string' && conversationId.trim()) {
    payload.conversation_id = conversationId.trim()
  }
  if (Array.isArray(offerIds) && offerIds.length > 0) {
    payload.offer_ids = offerIds
  }
  if (typeof designId === 'number' && Number.isInteger(designId)) {
    payload.design_id = designId
  }
  if (typeof maxPriceInr === 'number' && maxPriceInr >= 0) {
    payload.max_price_inr = maxPriceInr
  }

  const data = await apiClient.post('/guide/ask', payload, {
    signal,
    timeoutMs: 30000,
  })

  if (
    !data ||
    typeof data !== 'object' ||
    typeof data.answer !== 'string' ||
    typeof data.conversation_id !== 'string'
  ) {
    throw new ApiError({
      message: 'Unexpected response format from the Cultural Guide service.',
      status: 502,
      code: 'SERVER_ERROR',
      details: data,
    })
  }

  const normalizedSources = Array.isArray(data.sources)
    ? deduplicateGuideSources(
        data.sources.map(normalizeGuideSource).filter(Boolean),
      )
    : []

  return {
    conversation_id: data.conversation_id,
    answer: data.answer.trim(),
    sources: normalizedSources,
    matched_offers: Array.isArray(data.matched_offers)
      ? data.matched_offers.map(normalizeMatchedOffer).filter(Boolean)
      : [],
    used_fallback: Boolean(data.used_fallback),
    semantic_retrieval_used: Boolean(data.semantic_retrieval_used),
    retrieval_mode:
      typeof data.retrieval_mode === 'string' ? data.retrieval_mode : 'none',
    fallback_reason:
      typeof data.fallback_reason === 'string' && data.fallback_reason.trim()
        ? data.fallback_reason.trim()
        : null,
    needs_clarification: Boolean(data.needs_clarification),
    disclaimer:
      typeof data.disclaimer === 'string' && data.disclaimer.trim()
        ? data.disclaimer.trim()
        : '',
    followups: Array.isArray(data.followups)
      ? data.followups.filter(
          (item) => typeof item === 'string' && item.trim().length > 0,
        )
      : [],
  }
}
