import { ApiError, apiClient } from '../../services/apiClient.js'
import { API_BASE_URL } from '../../utils/config.js'

const VALID_VERIFICATION_STATUSES = new Set(['pending', 'approved', 'rejected'])
const VALID_EVIDENCE_STATUSES = new Set(['pending', 'reviewed', 'rejected'])

export const SELLER_STATUS_UNKNOWN = 'unknown'
export const SELLER_STATUS_UNVERIFIED_MESSAGE =
  'Unable to verify seller status. Please retry.'

export function isKnownSellerStatus(status) {
  return VALID_VERIFICATION_STATUSES.has(status)
}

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

export function resolveMediaUrl(rawPath) {
  if (typeof rawPath !== 'string') {
    return null
  }
  const trimmed = rawPath.trim()
  if (!trimmed) {
    return null
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed
  }
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return `${API_BASE_URL}${normalizedPath}`
}

export function getSellerInitials(name, fallbackEmail = '') {
  const cleanName = typeof name === 'string' ? name.trim() : ''
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    }
    return parts[0].slice(0, 2).toUpperCase()
  }
  const emailLocal =
    typeof fallbackEmail === 'string' ? fallbackEmail.trim().split('@')[0] : ''
  if (emailLocal) {
    return emailLocal.slice(0, 2).toUpperCase()
  }
  return 'S'
}

/**
 * Normalize the payload from GET /seller/me or PATCH /seller/me into safe display-ready values
 * without fabricating unreturned fields.
 */
export function normalizeSellerProfile(raw) {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const normalizedStatus =
    typeof raw.verification_status === 'string'
      ? raw.verification_status.trim().toLowerCase()
      : ''

  const verificationStatus = VALID_VERIFICATION_STATUSES.has(normalizedStatus)
    ? normalizedStatus
    : SELLER_STATUS_UNKNOWN

  const rawAvatarPath =
    typeof raw.profile_image_url === 'string' && raw.profile_image_url.trim()
      ? raw.profile_image_url.trim()
      : null

  return {
    publicId: typeof raw.public_id === 'string' ? raw.public_id.trim() : '',
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Artisan Workshop',
    email: typeof raw.email === 'string' ? raw.email.trim() : '',
    district: typeof raw.district === 'string' && raw.district.trim() ? raw.district.trim() : '',
    craft: typeof raw.craft === 'string' && raw.craft.trim() ? raw.craft.trim() : '',
    personalStory: typeof raw.personal_story === 'string' ? raw.personal_story.trim() : '',
    credentialSummary:
      typeof raw.credential_summary === 'string' ? raw.credential_summary.trim() : '',
    profileImagePath: rawAvatarPath,
    profileImageUrl: resolveMediaUrl(rawAvatarPath),
    verificationStatus,
    reviewedAt: typeof raw.reviewed_at === 'string' && raw.reviewed_at.trim() ? raw.reviewed_at : null,
    reviewReason:
      typeof raw.review_reason === 'string' && raw.review_reason.trim()
        ? raw.review_reason.trim()
        : null,
    designReviewStatus:
      raw.design_review_status === 'pending' || raw.design_review_status === 'rejected'
        ? raw.design_review_status
        : 'approved',
    designReviewReason:
      typeof raw.design_review_reason === 'string' && raw.design_review_reason.trim()
        ? raw.design_review_reason.trim()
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
    isListed: raw.is_listed !== false,
    rawImageUrl: typeof raw.image_url === 'string' && raw.image_url.trim() ? raw.image_url.trim() : '',
    imageUrl: resolveMediaUrl(raw.image_url) || '',
    images: Array.isArray(raw.images)
      ? raw.images.map((img) => ({
          imageId: Number(img.image_id),
          rawImageUrl: typeof img.image_url === 'string' ? img.image_url : '',
          imageUrl: resolveMediaUrl(img.image_url) || '',
          sortOrder: Number(img.sort_order ?? 0),
          isCover: Boolean(img.is_cover),
        }))
      : [],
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
    designReviewStatus:
      raw.design_review_status === 'pending' || raw.design_review_status === 'rejected'
        ? raw.design_review_status
        : 'approved',
    designReviewReason:
      typeof raw.design_review_reason === 'string' && raw.design_review_reason.trim()
        ? raw.design_review_reason.trim()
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

  if (verificationStatus === 'pending') {
    return {
      tone: 'pending',
      heading: 'Verification Pending Review',
      summary:
        'Your seller registration is queued for administrator review. While pending, you can inspect your profile and update your photo, while publishing offers and orders remain paused.',
      note: 'Admin approval verifies your workshop account separately from individual product evidence reviews.',
    }
  }

  return {
    tone: 'unknown',
    heading: 'Verification Status Unavailable',
    summary: SELLER_STATUS_UNVERIFIED_MESSAGE,
    note: 'Access to product publishing and orders remains paused until the backend confirms your verification status.',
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

export async function uploadSellerAvatar(file) {
  const formData = new FormData()
  formData.append('file', file)
  const updated = await apiClient.request('/seller/me/avatar', {
    method: 'PUT',
    body: formData,
  })
  return normalizeSellerProfile(updated)
}

export async function deleteSellerAvatar() {
  const updated = await apiClient.request('/seller/me/avatar', {
    method: 'DELETE',
  })
  return normalizeSellerProfile(updated)
}

export async function fetchSellerOffers({
  limit = 20,
  offset = 0,
  status,
  isListed,
  signal,
} = {}) {
  const params = { limit, offset }
  if (status) {
    params.status = status
  }
  if (typeof isListed === 'boolean') {
    params.is_listed = String(isListed)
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

export async function fetchSellerOfferById(offerId, { signal } = {}) {
  const rawId = typeof offerId === 'number' ? String(offerId) : String(offerId ?? '').trim()
  if (!/^\d+$/.test(rawId)) {
    throw new ApiError({
      message: 'Offer not found or you do not have access to edit it.',
      status: 404,
      code: 'NOT_FOUND',
    })
  }

  const numericOfferId = Number(rawId)
  if (!Number.isSafeInteger(numericOfferId) || numericOfferId <= 0) {
    throw new ApiError({
      message: 'Offer not found or you do not have access to edit it.',
      status: 404,
      code: 'NOT_FOUND',
    })
  }

  const raw = await apiClient.get(`/seller/offers/${numericOfferId}`, { signal })
  return normalizeSellerOffer(raw)
}

export async function createSellerOffer(payload) {
  const created = await apiClient.post('/seller/offers', payload)
  return normalizeSellerOffer(created)
}

export async function updateSellerOffer(offerId, payload) {
  const updated = await apiClient.patch(`/seller/offers/${offerId}`, payload)
  return normalizeSellerOffer(updated)
}

export async function updateSellerOfferVisibility(offerId, isListed) {
  const updated = await apiClient.patch(`/seller/offers/${offerId}`, {
    is_listed: Boolean(isListed),
  })
  return normalizeSellerOffer(updated)
}

export async function uploadOfferImage(offerId, file) {
  const formData = new FormData()
  formData.append('file', file)
  const updated = await apiClient.request(`/seller/offers/${offerId}/images`, {
    method: 'POST',
    body: formData,
  })
  return normalizeSellerOffer(updated)
}

export async function setOfferCoverImage(offerId, imageId) {
  const updated = await apiClient.patch(
    `/seller/offers/${offerId}/images/${imageId}/cover`,
    {},
  )
  return normalizeSellerOffer(updated)
}

export async function reorderOfferImages(offerId, imageIds, coverImageId = null) {
  const body = { image_ids: imageIds }
  if (coverImageId !== null && coverImageId !== undefined) {
    body.cover_image_id = coverImageId
  }
  const updated = await apiClient.patch(
    `/seller/offers/${offerId}/images/order`,
    body,
  )
  return normalizeSellerOffer(updated)
}

export async function deleteOfferImage(offerId, imageId) {
  const updated = await apiClient.request(
    `/seller/offers/${offerId}/images/${imageId}`,
    { method: 'DELETE' },
  )
  return normalizeSellerOffer(updated)
}

export async function fetchCatalogDesigns({ signal } = {}) {
  const payload = await apiClient.get('/designs', { signal })
  if (!Array.isArray(payload)) {
    return []
  }
  return payload.map((item) => ({
    designId: Number(item.design_id),
    title:
      typeof item.title === 'string' && item.title.trim() ? item.title.trim() : null,
    craftName: typeof item.craft_name === 'string' ? item.craft_name : '',
    district: typeof item.district === 'string' ? item.district : '',
    description: typeof item.description === 'string' ? item.description : '',
  }))
}

export async function submitNewSellerProduct(payload) {
  const created = await apiClient.post('/seller/products/new', payload)
  return {
    design: created?.design || null,
    offer: normalizeSellerOffer(created?.offer),
  }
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
