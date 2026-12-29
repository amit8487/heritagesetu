import { ApiError, apiClient } from '../../services/apiClient.js'
import { API_BASE_URL } from '../../utils/config.js'

const VALID_SELLER_STATUSES = new Set(['pending', 'approved', 'rejected'])
const VALID_EVIDENCE_STATUSES = new Set(['pending', 'reviewed', 'rejected'])

function normalizeStatus(raw, allowed, fallback) {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : fallback
  return allowed.has(val) ? val : fallback
}

export function normalizeProvenanceRecord(raw) {
  if (!raw || typeof raw !== 'object') return null

  const sellerStatus = normalizeStatus(
    raw.seller_status,
    VALID_SELLER_STATUSES,
    'pending',
  )
  const productEvidenceStatus = normalizeStatus(
    raw.product_evidence_status,
    VALID_EVIDENCE_STATUSES,
    'pending',
  )

  return {
    offerId: Number.isFinite(Number(raw.offer_id)) ? Number(raw.offer_id) : null,
    // Preserve public_provenance_id verbatim as an opaque string identifier
    publicProvenanceId:
      typeof raw.public_provenance_id === 'string' ? raw.public_provenance_id : '',
    artisanName:
      typeof raw.artisan_name === 'string' && raw.artisan_name.trim()
        ? raw.artisan_name.trim()
        : 'Artisan Workshop',
    craftName:
      typeof raw.craft_name === 'string' && raw.craft_name.trim()
        ? raw.craft_name.trim()
        : '',
    district:
      typeof raw.district === 'string' && raw.district.trim()
        ? raw.district.trim()
        : null,
    title:
      typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : null,
    material:
      typeof raw.material === 'string' && raw.material.trim()
        ? raw.material.trim()
        : null,
    priceInr:
      typeof raw.price_inr === 'number' && Number.isFinite(raw.price_inr)
        ? raw.price_inr
        : null,
    sellerStatus,
    productEvidenceStatus,
    evidenceLabel:
      typeof raw.evidence_label === 'string' && raw.evidence_label.trim()
        ? raw.evidence_label.trim()
        : productEvidenceStatus === 'reviewed'
          ? 'demo-reviewed'
          : productEvidenceStatus,
    evidenceSummary:
      typeof raw.evidence_summary === 'string' && raw.evidence_summary.trim()
        ? raw.evidence_summary.trim()
        : '',
    isPurchasable: Boolean(raw.is_purchasable),
    availabilityStatus:
      typeof raw.availability_status === 'string' ? raw.availability_status : '',
    statusNotice:
      typeof raw.status_notice === 'string' && raw.status_notice.trim()
        ? raw.status_notice.trim()
        : '',
    reviewedAt:
      typeof raw.reviewed_at === 'string' && raw.reviewed_at.trim()
        ? raw.reviewed_at
        : null,
    isDemo: raw.is_demo !== false,
    disclaimer:
      typeof raw.disclaimer === 'string' && raw.disclaimer.trim()
        ? raw.disclaimer.trim()
        : 'Demo provenance record only; QR alone does not certify authenticity.',
  }
}

export function getProvenanceQrUrl(publicId) {
  const cleaned = typeof publicId === 'string' ? publicId.trim() : ''
  if (!cleaned) return ''
  const base = API_BASE_URL.replace(/\/+$/, '')
  return `${base}/verify/${encodeURIComponent(cleaned)}/qr`
}

export function formatInr(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return null
  }
  return `₹${new Intl.NumberFormat('en-IN').format(amount)}`
}

export function formatReviewedTimestamp(isoTimestamp) {
  if (!isoTimestamp) return null
  const parsed = new Date(isoTimestamp)
  if (Number.isNaN(parsed.getTime())) return isoTimestamp
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed)
}

export async function fetchProvenanceRecord(publicId, { signal } = {}) {
  const cleaned = typeof publicId === 'string' ? publicId.trim() : ''
  if (!cleaned) {
    throw new ApiError({
      message: 'Provenance record not found.',
      status: 404,
      code: 'NOT_FOUND',
    })
  }

  const payload = await apiClient.get(
    `/verify/${encodeURIComponent(cleaned)}`,
    { signal },
  )
  return normalizeProvenanceRecord(payload)
}
