import { apiClient } from '../../services/apiClient.js'

const VALID_VERIFICATION_STATUSES = new Set(['pending', 'approved', 'rejected'])

/**
 * Normalize the payload from GET /seller/me into safe display-ready values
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

export function getVerificationGuidance(verificationStatus, reviewReason = null) {
  if (verificationStatus === 'approved') {
    return {
      tone: 'approved',
      heading: 'Seller Account Approved',
      summary:
        'Your workshop identity is verified and approved to publish craft offers once product management is enabled.',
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
      'Your seller registration is queued for administrator review. While pending, you can inspect your workshop profile, but publishing public offers is disabled.',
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

export async function fetchSellerProfile({ signal } = {}) {
  const payload = await apiClient.get('/seller/me', { signal })
  return normalizeSellerProfile(payload)
}
