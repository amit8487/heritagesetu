import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  LoadingIndicator,
  SellerStatusBadge,
  TextField,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import styles from './AdminDashboard.module.css'
import { formatDateTime, verifySeller } from './adminApi.js'

export function SellerReviewDetail({
  seller,
  isLoading,
  error,
  onRetry,
  onClose,
  onDecisionComplete,
}) {
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [pendingDecision, setPendingDecision] = useState(null) // 'approved' | 'rejected' | null
  const [submitError, setSubmitError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    setReason('')
    setReasonError('')
    setPendingDecision(null)
    setSubmitError(null)
  }, [seller?.publicId])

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
      <Card as="section" accent="terracotta" aria-label="Loading seller application">
        <CardBody>
          <LoadingIndicator label="Loading seller verification record…" />
        </CardBody>
      </Card>
    )
  }

  if (error) {
    return (
      <ErrorState
        title={error.status === 404 ? 'Seller record not found' : 'Unable to load seller detail'}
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

  if (!seller) {
    return (
      <Card as="section" accent="gold">
        <CardBody>
          <p className={styles.summaryCopy}>
            Select a pending seller application from the queue to inspect workshop
            credentials and record a verification decision.
          </p>
        </CardBody>
      </Card>
    )
  }

  const reviewedLabel = formatDateTime(seller.reviewedAt)

  function handleSelectDecision(decision) {
    setSubmitError(null)
    if (!reason.trim()) {
      setReasonError('A verification reason is required before approving or rejecting.')
      return
    }
    setReasonError('')
    setPendingDecision(decision)
  }

  async function handleConfirmDecision() {
    if (!pendingDecision || isSubmitting) return
    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      setReasonError('A verification reason is required.')
      setPendingDecision(null)
      return
    }

    setSubmitError(null)
    setIsSubmitting(true)

    try {
      const result = await verifySeller(seller.publicId, {
        status: pendingDecision,
        reason: trimmedReason,
      })
      onDecisionComplete(seller, result)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors?.reason) {
          setReasonError(err.fieldErrors.reason)
        }
        setSubmitError({ status: err.status, message: err.message })
      } else {
        setSubmitError({
          status: 0,
          message: 'Unable to submit seller verification decision right now.',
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
      accent="terracotta"
      elevated
      aria-labelledby="seller-review-detail-heading"
    >
      <CardHeader
        headingId="seller-review-detail-heading"
        title={seller.name}
        subtitle={`${seller.craft} · ${seller.district}`}
        action={
          <div className={styles.headerActions}>
            <SellerStatusBadge status={seller.verificationStatus} />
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
            <dt className={styles.detailLabel}>Email</dt>
            <dd className={styles.detailValue}>
              {seller.email || <span className={styles.detailMuted}>Not provided</span>}
            </dd>
          </div>

          <div className={styles.detailItem}>
            <dt className={styles.detailLabel}>Seller Public ID (UUID4)</dt>
            <dd className={styles.detailValue}>
              <code className={styles.monoCode}>{seller.publicId}</code>
            </dd>
          </div>

          <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
            <dt className={styles.detailLabel}>Personal / Workshop Story</dt>
            <dd className={styles.detailValue}>
              {seller.personalStory || (
                <span className={styles.detailMuted}>No personal story provided.</span>
              )}
            </dd>
          </div>

          <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
            <dt className={styles.detailLabel}>Credential Summary</dt>
            <dd className={styles.detailValue}>
              {seller.credentialSummary || (
                <span className={styles.detailMuted}>
                  No credential summary submitted.
                </span>
              )}
            </dd>
          </div>

          {reviewedLabel || seller.reviewReason ? (
            <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
              <dt className={styles.detailLabel}>Prior Review Record</dt>
              <dd className={styles.detailValue}>
                {[
                  reviewedLabel ? `Reviewed ${reviewedLabel}` : null,
                  seller.reviewReason || null,
                ]
                  .filter(Boolean)
                  .join(' — ')}
              </dd>
            </div>
          ) : null}
        </dl>

        <div className={styles.formStack}>
          <div className={styles.infoBanner} role="note">
            Approving this seller enables their account to submit craft offers.
            Individual product offers still require separate evidence review.
          </div>

          {submitError ? (
            <ErrorState
              compact
              title={
                submitError.status === 401
                  ? 'Session expired'
                  : 'Verification request failed'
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
            label="Reviewer Note / Decision Reason"
            name="seller_review_reason"
            multiline
            rows={3}
            placeholder="e.g., Synthetic demo credentials reviewed and workshop identity confirmed."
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
                {pendingDecision === 'approved'
                  ? 'Approve Seller Account'
                  : 'Reject Seller Account'}
                ?
              </p>
              <div className={styles.actionRow}>
                <Button
                  variant={pendingDecision === 'approved' ? 'secondary' : 'primary'}
                  size="sm"
                  loading={isSubmitting}
                  loadingText="Submitting Decision…"
                  onClick={handleConfirmDecision}
                >
                  Confirm{' '}
                  {pendingDecision === 'approved' ? 'Approval' : 'Rejection'}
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
                onClick={() => handleSelectDecision('approved')}
              >
                Approve Seller
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() => handleSelectDecision('rejected')}
              >
                Reject Seller
              </Button>
            </div>
          )}
        </div>
      </CardBody>
    </Card>
  )
}

export default SellerReviewDetail
