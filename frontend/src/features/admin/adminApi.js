import { apiClient } from '../../services/apiClient.js'

const VALID_SELLER_STATUSES = new Set(['pending', 'approved', 'rejected'])
const VALID_EVIDENCE_STATUSES = new Set(['pending', 'reviewed', 'rejected'])
const VALID_DESIGN_STATUSES = new Set(['pending', 'approved', 'rejected'])

function normalizeDesignStatus(raw) {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : 'pending'
  return VALID_DESIGN_STATUSES.has(val) ? val : 'pending'
}

export function normalizeAdminDesign(raw) {
  if (!raw || typeof raw !== 'object') return null
  return {
    designId: Number(raw.design_id),
    designName: typeof raw.design_name === 'string' ? raw.design_name.trim() : '',
    craftName: typeof raw.craft_name === 'string' ? raw.craft_name.trim() : '',
    district: typeof raw.district === 'string' ? raw.district.trim() : '',
    description: typeof raw.description === 'string' ? raw.description.trim() : '',
    submittedByArtisanPublicId:
      typeof raw.submitted_by_artisan_public_id === 'string'
        ? raw.submitted_by_artisan_public_id.trim()
        : '',
    artisanName:
      typeof raw.artisan_name === 'string' && raw.artisan_name.trim()
        ? raw.artisan_name.trim()
        : 'Artisan Workshop',
    reviewStatus: normalizeDesignStatus(raw.review_status),
    offerCount: Number(raw.offer_count ?? 0),
    sampleOfferId:
      raw.sample_offer_id !== null && raw.sample_offer_id !== undefined
        ? Number(raw.sample_offer_id)
        : null,
    sampleOfferTitle:
      typeof raw.sample_offer_title === 'string' && raw.sample_offer_title.trim()
        ? raw.sample_offer_title.trim()
        : null,
    reviewedAt:
      typeof raw.reviewed_at === 'string' && raw.reviewed_at.trim()
        ? raw.reviewed_at
        : null,
    reviewReason:
      typeof raw.review_reason === 'string' && raw.review_reason.trim()
        ? raw.review_reason.trim()
        : null,
  }
}

function normalizeSellerStatus(raw) {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : 'pending'
  return VALID_SELLER_STATUSES.has(val) ? val : 'pending'
}

function normalizeEvidenceStatus(raw) {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : 'pending'
  return VALID_EVIDENCE_STATUSES.has(val) ? val : 'pending'
}

export function normalizeAdminSeller(raw) {
  if (!raw || typeof raw !== 'object') return null
  return {
    publicId: typeof raw.public_id === 'string' ? raw.public_id.trim() : '',
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Artisan Workshop',
    email: typeof raw.email === 'string' ? raw.email.trim() : '',
    district: typeof raw.district === 'string' ? raw.district.trim() : '',
    craft: typeof raw.craft === 'string' ? raw.craft.trim() : '',
    personalStory: typeof raw.personal_story === 'string' ? raw.personal_story.trim() : '',
    credentialSummary:
      typeof raw.credential_summary === 'string' ? raw.credential_summary.trim() : '',
    verificationStatus: normalizeSellerStatus(raw.verification_status),
    reviewedAt: typeof raw.reviewed_at === 'string' && raw.reviewed_at.trim() ? raw.reviewed_at : null,
    reviewerId: typeof raw.reviewer_id === 'string' && raw.reviewer_id.trim() ? raw.reviewer_id.trim() : null,
    reviewReason:
      typeof raw.review_reason === 'string' && raw.review_reason.trim()
        ? raw.review_reason.trim()
        : null,
  }
}

export function normalizeAdminOffer(raw) {
  if (!raw || typeof raw !== 'object') return null
  const evidenceStatus = normalizeEvidenceStatus(raw.product_evidence_status)
  return {
    offerId: Number(raw.offer_id),
    artisanPublicId:
      typeof raw.artisan_public_id === 'string' ? raw.artisan_public_id.trim() : '',
    artisanName:
      typeof raw.artisan_name === 'string' && raw.artisan_name.trim()
        ? raw.artisan_name.trim()
        : 'Artisan Workshop',
    designId: Number(raw.design_id),
    craftName: typeof raw.craft_name === 'string' ? raw.craft_name.trim() : '',
    district: typeof raw.district === 'string' ? raw.district.trim() : '',
    title: typeof raw.title === 'string' ? raw.title.trim() : '',
    material: typeof raw.material === 'string' ? raw.material.trim() : '',
    priceInr: Number(raw.price_inr),
    stock: Number(raw.stock),
    imageUrl: typeof raw.image_url === 'string' && raw.image_url.trim() ? raw.image_url.trim() : null,
    evidenceSummary:
      typeof raw.evidence_summary === 'string' && raw.evidence_summary.trim()
        ? raw.evidence_summary.trim()
        : 'Not yet reviewed',
    sellerVerificationStatus: normalizeSellerStatus(raw.seller_verification_status),
    productEvidenceStatus: evidenceStatus,
    evidenceLabel:
      typeof raw.evidence_label === 'string' && raw.evidence_label.trim()
        ? raw.evidence_label.trim()
        : evidenceStatus === 'reviewed'
          ? 'demo-reviewed'
          : evidenceStatus,
    // Preserve public_provenance_id verbatim as an opaque string identifier
    publicProvenanceId:
      typeof raw.public_provenance_id === 'string' ? raw.public_provenance_id : '',
    reviewedAt: typeof raw.reviewed_at === 'string' && raw.reviewed_at.trim() ? raw.reviewed_at : null,
    reviewerId: typeof raw.reviewer_id === 'string' && raw.reviewer_id.trim() ? raw.reviewer_id.trim() : null,
    reviewReason:
      typeof raw.review_reason === 'string' && raw.review_reason.trim()
        ? raw.review_reason.trim()
        : null,
    isDemo: raw.is_demo !== false,
  }
}

export function formatInr(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return '₹0'
  }
  return `₹${new Intl.NumberFormat('en-IN').format(amount)}`
}

export function formatDateTime(isoTimestamp) {
  if (!isoTimestamp) return null
  const parsed = new Date(isoTimestamp)
  if (Number.isNaN(parsed.getTime())) return isoTimestamp
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed)
}

export async function fetchPendingSellers({ signal } = {}) {
  const payload = await apiClient.get('/admin/sellers/pending', { signal })
  if (!Array.isArray(payload)) return []
  return payload.map(normalizeAdminSeller).filter(Boolean)
}

export async function fetchAdminSellerDetail(sellerPublicId, { signal } = {}) {
  const payload = await apiClient.get(
    `/admin/sellers/${encodeURIComponent(sellerPublicId)}`,
    { signal },
  )
  return normalizeAdminSeller(payload)
}

export async function verifySeller(sellerPublicId, { status, reason }) {
  return apiClient.patch(
    `/admin/sellers/${encodeURIComponent(sellerPublicId)}/verify`,
    { status, reason },
  )
}

export async function fetchPendingOffers({
  limit = 20,
  offset = 0,
  signal,
} = {}) {
  const payload = await apiClient.get('/admin/offers/pending', {
    params: { limit, offset },
    signal,
  })
  const items = Array.isArray(payload?.items)
    ? payload.items.map(normalizeAdminOffer).filter(Boolean)
    : []

  return {
    total: typeof payload?.total === 'number' ? payload.total : items.length,
    limit: typeof payload?.limit === 'number' ? payload.limit : limit,
    offset: typeof payload?.offset === 'number' ? payload.offset : offset,
    items,
  }
}

export async function fetchAdminOfferDetail(offerId, { signal } = {}) {
  const payload = await apiClient.get(`/admin/offers/${offerId}`, { signal })
  return normalizeAdminOffer(payload)
}

export async function verifyOfferEvidence(offerId, { status, reason }) {
  return apiClient.patch(`/admin/offers/${offerId}/verify`, {
    status,
    reason,
  })
}

export async function fetchPendingDesigns({
  limit = 20,
  offset = 0,
  signal,
} = {}) {
  const payload = await apiClient.get('/admin/designs/pending', {
    params: { limit, offset },
    signal,
  })
  const items = Array.isArray(payload?.items)
    ? payload.items.map(normalizeAdminDesign).filter(Boolean)
    : []

  return {
    total: typeof payload?.total === 'number' ? payload.total : items.length,
    limit: typeof payload?.limit === 'number' ? payload.limit : limit,
    offset: typeof payload?.offset === 'number' ? payload.offset : offset,
    items,
  }
}

export async function fetchAdminDesignDetail(designId, { signal } = {}) {
  const payload = await apiClient.get(`/admin/designs/${designId}`, { signal })
  return normalizeAdminDesign(payload)
}

export async function verifyDesign(designId, { status, reason }) {
  return apiClient.patch(`/admin/designs/${designId}/verify`, {
    status,
    reason,
  })
}
