import { apiClient } from '../../services/apiClient.js'

const VALID_VERIFICATION_STATUSES = new Set(['pending', 'approved', 'rejected'])
const VALID_EVIDENCE_STATUSES = new Set(['pending', 'reviewed', 'rejected'])

export const OFFER_STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'reviewed', label: 'Demo-Reviewed' },
  { value: 'rejected', label: 'Rejected' },
]

export const ORDER_STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'placed', label: 'Placed' },
  { value: 'cancelled', label: 'Cancelled' },
]

/**
 * Normalize the payload from GET /seller/me or PATCH /seller/me into safe display-ready values
 * without fabricating unreturned fields.
 */
export function normalizeSellerProfile(raw) {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const rawStatus =
    typeof raw.verification_status === 'string'
      ? raw.verification_status.trim().toLowerCase()
      : 'pending'

  const verificationStatus = VALID_VERIFICATION_STATUSES.has(rawStatus)
    ? rawStatus
    : 'pending'

  return {
    publicId: typeof raw.public_id === 'string' ? raw.public_id.trim() : '',
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Artisan Workshop',
    email: typeof raw.email === 'string' ? raw.email.trim() : '',
    district: typeof raw.district === 'string' && raw.district.trim() ? raw.district.trim() : '',
    craft: typeof raw.craft === 'string' && raw.craft.trim() ? raw.craft.trim() : '',
    personalStory: typeof raw.personal_story === 'string' ? raw.personal_story.trim() : '',
    credentialSummary:
      typeof raw.credential_summary === 'string' ? raw.credential_summary.trim() : '',
    verificationStatus,
    reviewedAt: typeof raw.reviewed_at === 'string' && raw.reviewed_at.trim() ? raw.reviewed_at : null,
    reviewReason:
      typeof raw.review_reason === 'string' && raw.review_reason.trim()
        ? raw.review_reason.trim()
        : null,
  }
}

export function normalizeSellerOffer(raw) {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const rawEvidenceStatus =
    typeof raw.product_evidence_status === 'string'
      ? raw.product_evidence_status.trim().toLowerCase()
      : 'pending'

  const productEvidenceStatus = VALID_EVIDENCE_STATUSES.has(rawEvidenceStatus)
    ? rawEvidenceStatus
    : 'pending'

  return {
    offerId: Number(raw.offer_id),
    artisanPublicId:
      typeof raw.artisan_public_id === 'string' ? raw.artisan_public_id.trim() : '',
    designId: Number(raw.design_id),
    title: typeof raw.title === 'string' ? raw.title : '',
    material: typeof raw.material === 'string' ? raw.material : '',
    priceInr: Number(raw.price_inr),
    stock: Number(raw.stock),
    imageUrl: typeof raw.image_url === 'string' && raw.image_url.trim() ? raw.image_url.trim() : '',
    evidenceSummary:
      typeof raw.evidence_summary === 'string' && raw.evidence_summary.trim()
        ? raw.evidence_summary.trim()
        : 'Not yet reviewed',
    productEvidenceStatus,
    evidenceLabel:
      typeof raw.evidence_label === 'string' && raw.evidence_label.trim()
        ? raw.evidence_label.trim()
        : productEvidenceStatus === 'reviewed'
          ? 'demo-reviewed'
          : productEvidenceStatus,
    // Preserve public_provenance_id verbatim as an opaque string identifier
    publicProvenanceId:
      typeof raw.public_provenance_id === 'string' ? raw.public_provenance_id : '',
    provenanceUrl: typeof raw.provenance_url === 'string' ? raw.provenance_url : '',
    reviewedAt: typeof raw.reviewed_at === 'string' && raw.reviewed_at.trim() ? raw.reviewed_at : null,
    reviewReason:
      typeof raw.review_reason === 'string' && raw.review_reason.trim()
        ? raw.review_reason.trim()
        : null,
  }
}

export function getVerificationGuidance(verificationStatus, reviewReason = null) {
  if (verificationStatus === 'approved') {
    return {
      tone: 'approved',
      heading: 'Seller Account Approved',
      summary:
        'Your workshop identity is verified and approved to publish craft offers.',
      note: 'Note: Seller approval covers your workshop account only and does not automatically verify or certify individual products.',
    }
  }

  if (verificationStatus === 'rejected') {
    return {
      tone: 'rejected',
      heading: 'Verification Requires Attention',
      summary:
        'Your seller verification was not approved. Publishing public offers remains disabled until your credentials are updated and re-reviewed by an administrator.',
      note: reviewReason
        ? `Reviewer note: ${reviewReason}`
        : 'No specific reviewer reason was recorded on this account.',
    }
  }

  return {
    tone: 'pending',
    heading: 'Verification Pending Review',
    summary:
      'Your seller registration is queued for administrator review. While pending, you can inspect your existing offers, but publishing new public offers is disabled.',
    note: 'Admin approval verifies your workshop account separately from individual product evidence reviews.',
  }
}

export function formatReviewedTimestamp(isoTimestamp) {
  if (!isoTimestamp) return null
  const parsed = new Date(isoTimestamp)
  if (Number.isNaN(parsed.getTime())) {
    return isoTimestamp
  }
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed)
}

export function formatInr(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return '₹0'
  }
  return `₹${new Intl.NumberFormat('en-IN').format(amount)}`
}

export async function fetchSellerProfile({ signal } = {}) {
  const payload = await apiClient.get('/seller/me', { signal })
  return normalizeSellerProfile(payload)
}

export async function updateSellerProfile(payload) {
  const updated = await apiClient.patch('/seller/me', payload)
  return normalizeSellerProfile(updated)
}

export async function fetchSellerOffers({
  limit = 20,
  offset = 0,
  status,
  signal,
} = {}) {
  const params = { limit, offset }
  if (status) {
    params.status = status
  }
  const payload = await apiClient.get('/seller/offers', { params, signal })
  const items = Array.isArray(payload?.items)
    ? payload.items.map(normalizeSellerOffer).filter(Boolean)
    : []

  return {
    artisanPublicId:
      typeof payload?.artisan_public_id === 'string' ? payload.artisan_public_id : '',
    total: typeof payload?.total === 'number' ? payload.total : items.length,
    limit: typeof payload?.limit === 'number' ? payload.limit : limit,
    offset: typeof payload?.offset === 'number' ? payload.offset : offset,
    items,
  }
}

export async function createSellerOffer(payload) {
  const created = await apiClient.post('/seller/offers', payload)
  return normalizeSellerOffer(created)
}

export async function updateSellerOffer(offerId, payload) {
  const updated = await apiClient.patch(`/seller/offers/${offerId}`, payload)
  return normalizeSellerOffer(updated)
}

export async function fetchCatalogDesigns({ signal } = {}) {
  const payload = await apiClient.get('/designs', { signal })
  if (!Array.isArray(payload)) {
    return []
  }
  return payload.map((item) => ({
    designId: Number(item.design_id),
    craftName: typeof item.craft_name === 'string' ? item.craft_name : '',
    district: typeof item.district === 'string' ? item.district : '',
    description: typeof item.description === 'string' ? item.description : '',
  }))
}

export function normalizeSellerOrderItem(raw) {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const rawStatus =
    typeof raw.order_status === 'string'
      ? raw.order_status.trim().toLowerCase()
      : 'placed'

  return {
    itemId: Number(raw.item_id),
    orderId: Number(raw.order_id),
    offerId: Number(raw.offer_id),
    offerTitle:
      typeof raw.offer_title === 'string' && raw.offer_title.trim()
        ? raw.offer_title.trim()
        : `Offer #${raw.offer_id}`,
    quantity: Number(raw.quantity),
    unitPriceInr: Number(raw.unit_price_inr),
    lineTotalInr: Number(raw.line_total_inr),
    orderStatus: rawStatus === 'cancelled' ? 'cancelled' : 'placed',
    createdAt:
      typeof raw.created_at === 'string' && raw.created_at.trim()
        ? raw.created_at
        : null,
  }
}

export async function fetchSellerOrders({ signal } = {}) {
  const payload = await apiClient.get('/seller/orders', { signal })
  const items = Array.isArray(payload?.items)
    ? payload.items.map(normalizeSellerOrderItem).filter(Boolean)
    : []

  return {
    artisanPublicId:
      typeof payload?.artisan_public_id === 'string'
        ? payload.artisan_public_id
        : '',
    items,
  }
}
