import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  LoadingIndicator,
  ProductEvidenceBadge,
  SellerStatusBadge,
  TextField,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import styles from './AdminDashboard.module.css'
import { formatDateTime, formatInr, verifyOfferEvidence } from './adminApi.js'

export function OfferReviewDetail({
  offer,
  isLoading,
  error,
  onRetry,
  onClose,
  onDecisionComplete,
}) {
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [pendingDecision, setPendingDecision] = useState(null) // 'reviewed' | 'rejected' | null
  const [submitError, setSubmitError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [imageBroken, setImageBroken] = useState(false)

  useEffect(() => {
    setReason('')
    setReasonError('')
    setPendingDecision(null)
    setSubmitError(null)
    setImageBroken(false)
  }, [offer?.offerId])

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSubmitting, onClose])

  if (isLoading) {
    return (
      <Card as="section" accent="gold" aria-label="Loading offer evidence detail">
        <CardBody>
          <LoadingIndicator label="Loading product offer evidence…" />
        </CardBody>
      </Card>
    )
  }

  if (error) {
    return (
      <ErrorState
        title={error.status === 404 ? 'Offer not found' : 'Unable to load offer detail'}
        message={error.message}
        onRetry={error.status === 404 ? undefined : onRetry}
        action={
          <Button variant="outline" size="sm" onClick={onClose}>
            ← Back to Queue
          </Button>
        }
      />
    )
  }

  if (!offer) {
    return (
      <Card as="section" accent="gold">
        <CardBody>
          <p className={styles.summaryCopy}>
            Select a pending product offer from the queue to inspect craft evidence and
            record a demo-reviewed or rejected decision.
          </p>
        </CardBody>
      </Card>
    )
  }

  const reviewedLabel = formatDateTime(offer.reviewedAt)
  const hasProvenanceId =
    typeof offer.publicProvenanceId === 'string' &&
    offer.publicProvenanceId.length > 0

  function handleSelectDecision(decision) {
    setSubmitError(null)
    if (!reason.trim()) {
      setReasonError('A review reason is required before submitting a decision.')
      return
    }
    setReasonError('')
    setPendingDecision(decision)
  }

  async function handleConfirmDecision() {
    if (!pendingDecision || isSubmitting) return
    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      setReasonError('A review reason is required.')
      setPendingDecision(null)
      return
    }

    setSubmitError(null)
    setIsSubmitting(true)

    try {
      const result = await verifyOfferEvidence(offer.offerId, {
        status: pendingDecision,
        reason: trimmedReason,
      })
      onDecisionComplete(offer, result)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors?.reason) {
          setReasonError(err.fieldErrors.reason)
        }
        setSubmitError({ status: err.status, message: err.message })
      } else {
        setSubmitError({
          status: 0,
          message: 'Unable to submit offer evidence review right now.',
        })
      }
      setPendingDecision(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card
      as="section"
      accent="gold"
      elevated
      aria-labelledby="offer-review-detail-heading"
    >
      <CardHeader
        headingId="offer-review-detail-heading"
        title={offer.title}
        subtitle={`Offer #${offer.offerId} · ${offer.craftName} (${offer.district})`}
        action={
          <div className={styles.headerActions}>
            <ProductEvidenceBadge status={offer.productEvidenceStatus} />
            <Button
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Close
            </Button>
          </div>
        }
      />

      <CardBody>
        <div className={styles.mobileBackRow}>
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            ← Back to Queue
          </Button>
        </div>

        <dl className={styles.detailList}>
          <div className={styles.detailItem}>
            <dt className={styles.detailLabel}>Seller Workshop (Separate Status)</dt>
            <dd className={styles.detailValue}>
              {offer.artisanName}{' '}
              <SellerStatusBadge status={offer.sellerVerificationStatus} />
            </dd>
          </div>

          <div className={styles.detailItem}>
            <dt className={styles.detailLabel}>Artisan Public ID (UUID4)</dt>
            <dd className={styles.detailValue}>
              <code className={styles.monoCode}>{offer.artisanPublicId}</code>
            </dd>
          </div>

          <div className={styles.detailItem}>
            <dt className={styles.detailLabel}>Material</dt>
            <dd className={styles.detailValue}>{offer.material}</dd>
          </div>

          <div className={styles.detailItem}>
            <dt className={styles.detailLabel}>Price &amp; Stock</dt>
            <dd className={styles.detailValue}>
              {formatInr(offer.priceInr)} · Stock: {offer.stock} (Design #
              {offer.designId})
            </dd>
          </div>

          <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
            <dt className={styles.detailLabel}>Evidence Summary</dt>
            <dd className={styles.detailValue}>{offer.evidenceSummary}</dd>
          </div>

          <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
            <dt className={styles.detailLabel}>Product Image</dt>
            <dd className={styles.detailValue}>
              {offer.imageUrl && !imageBroken ? (
                <img
                  src={offer.imageUrl}
                  alt={offer.title}
                  className={styles.offerImage}
                  onError={() => setImageBroken(true)}
                />
              ) : (
                <span className={styles.detailMuted}>
                  {imageBroken
                    ? 'Image URL could not be loaded in browser.'
                    : 'No product image URL provided.'}
                </span>
              )}
            </dd>
          </div>

          <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
            <dt className={styles.detailLabel}>Provenance Record</dt>
            <dd className={styles.detailValue}>
              {hasProvenanceId ? (
                <div className={styles.headerActions}>
                  <code className={styles.monoCode}>{offer.publicProvenanceId}</code>
                  <Link
                    className={styles.provenanceLink}
                    to={`/verify/${encodeURIComponent(offer.publicProvenanceId)}`}
                  >
                    View Provenance Record →
                  </Link>
                </div>
              ) : (
                <span className={styles.detailMuted}>Unavailable</span>
              )}
            </dd>
          </div>

          {reviewedLabel || offer.reviewReason ? (
            <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
              <dt className={styles.detailLabel}>Prior Evidence Review</dt>
              <dd className={styles.detailValue}>
                {[
                  reviewedLabel ? `Reviewed ${reviewedLabel}` : null,
                  offer.reviewReason || null,
                ]
                  .filter(Boolean)
                  .join(' — ')}
              </dd>
            </div>
          ) : null}
        </dl>

        <div className={styles.formStack}>
          <div className={styles.guidelineBanner} role="note">
            Marking an offer as <strong>Demo-Reviewed</strong> records internal
            synthetic evidence review only — it is not government or GI certification.
          </div>

          {submitError ? (
            <ErrorState
              compact
              title={
                submitError.status === 401
                  ? 'Session expired'
                  : 'Evidence review failed'
              }
              message={submitError.message}
              action={
                submitError.status === 401 ? (
                  <Button as={Link} to="/admin/login" variant="outline" size="sm">
                    Sign in again
                  </Button>
                ) : null
              }
            />
          ) : null}

          <TextField
            label="Evidence Review Reason"
            name="offer_review_reason"
            multiline
            rows={3}
            placeholder="e.g., Synthetic loom process notes and weave photos reviewed."
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
              if (reasonError) setReasonError('')
              if (submitError) setSubmitError(null)
            }}
            error={reasonError}
            disabled={isSubmitting}
            required
          />

          {pendingDecision ? (
            <div className={styles.confirmBox} role="alertdialog" aria-live="polite">
              <p className={styles.confirmText}>
                Confirm decision:{' '}
                {pendingDecision === 'reviewed'
                  ? 'Approve Evidence (Demo-Reviewed)'
                  : 'Reject Product Evidence'}
                ?
              </p>
              <div className={styles.actionRow}>
                <Button
                  variant={pendingDecision === 'reviewed' ? 'secondary' : 'primary'}
                  size="sm"
                  loading={isSubmitting}
                  loadingText="Submitting Review…"
                  onClick={handleConfirmDecision}
                >
                  Confirm{' '}
                  {pendingDecision === 'reviewed' ? 'Demo-Reviewed' : 'Rejection'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={() => setPendingDecision(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className={styles.actionRow}>
              <Button
                variant="secondary"
                size="sm"
                disabled={isSubmitting}
                onClick={() => handleSelectDecision('reviewed')}
              >
                Approve Evidence (Demo-Reviewed)
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() => handleSelectDecision('rejected')}
              >
                Reject Evidence
              </Button>
            </div>
          )}
        </div>
      </CardBody>
    </Card>
  )
}

export default OfferReviewDetail
