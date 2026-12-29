import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  LoadingIndicator,
  StatusBadge,
  TextField,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import styles from './AdminDashboard.module.css'
import { formatDateTime, verifyDesign } from './adminApi.js'

export function DesignReviewDetail({
  design,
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
      <Card as="section" accent="gold" aria-label="Loading design detail">
        <CardBody>
          <LoadingIndicator label="Loading submitted craft design…" />
        </CardBody>
      </Card>
    )
  }

  if (error) {
    return (
      <ErrorState
        title={error.status === 404 ? 'Design not found' : 'Could not load design'}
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

  if (!design) {
    return (
      <Card as="section" accent="gold">
        <CardBody>
          <p className={styles.summaryCopy}>
            Select a pending seller-submitted design from the queue to inspect its
            craft category, district, description, and record an approval or rejection.
          </p>
        </CardBody>
      </Card>
    )
  }

  const reviewedLabel = formatDateTime(design.reviewedAt)

  function handleSelectDecision(decision) {
    setSubmitError(null)
    if (!reason.trim()) {
      setReasonError('A review reason is required before approving or rejecting.')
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
      const result = await verifyDesign(design.designId, {
        status: pendingDecision,
        reason: trimmedReason,
      })
      onDecisionComplete(design, result)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors?.reason) {
          setReasonError(err.fieldErrors.reason)
        }
        setSubmitError({ status: err.status, message: err.message })
      } else {
        setSubmitError({
          status: 0,
          message: 'Unable to submit design decision right now. Please try again.',
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card as="section" accent="gold" aria-labelledby="design-detail-heading">
      <CardHeader
        headingId="design-detail-heading"
        title={design.designName}
        subtitle={`Design #${design.designId} · ${design.craftName} · ${design.district}`}
        action={
          <StatusBadge
            kind="seller"
            status={design.reviewStatus}
            label={`Design: ${design.reviewStatus}`}
          />
        }
      />

      <CardBody>
        <div className={styles.mobileBackRow}>
          <Button variant="outline" size="sm" onClick={onClose}>
            ← Back to Queue
          </Button>
        </div>

        <div className={styles.infoBanner} role="note">
          Approving a design adds it to the public craft catalog; individual product
          evidence is reviewed separately in the Product Evidence queue.
        </div>

        <dl className={styles.detailList}>
          <div className={styles.detailItem}>
            <dt className={styles.detailLabel}>Submitted By</dt>
            <dd className={styles.detailValue}>{design.artisanName}</dd>
          </div>

          <div className={styles.detailItem}>
            <dt className={styles.detailLabel}>Artisan Public ID (UUID4)</dt>
            <dd className={styles.detailValue}>
              <code className={styles.monoCode}>{design.submittedByArtisanPublicId}</code>
            </dd>
          </div>

          <div className={styles.detailItem}>
            <dt className={styles.detailLabel}>Craft Category &amp; District</dt>
            <dd className={styles.detailValue}>
              {design.craftName} · {design.district}
            </dd>
          </div>

          <div className={styles.detailItem}>
            <dt className={styles.detailLabel}>Linked Offer</dt>
            <dd className={styles.detailValue}>
              {design.sampleOfferId
                ? `Offer #${design.sampleOfferId}${design.sampleOfferTitle ? ` (${design.sampleOfferTitle})` : ''}`
                : `${design.offerCount} offer(s)`}
            </dd>
          </div>

          <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
            <dt className={styles.detailLabel}>Seller-Submitted Description</dt>
            <dd className={styles.detailValue}>{design.description}</dd>
          </div>

          {reviewedLabel ? (
            <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
              <dt className={styles.detailLabel}>Previous Review</dt>
              <dd className={styles.detailValue}>
                {reviewedLabel}
                {design.reviewReason ? ` — ${design.reviewReason}` : ''}
              </dd>
            </div>
          ) : null}
        </dl>

        <form className={styles.formStack} onSubmit={(e) => e.preventDefault()} noValidate>
          {submitError ? (
            <ErrorState
              compact
              title={
                submitError.status === 401
                  ? 'Session expired'
                  : 'Decision submission failed'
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
            label="Design Review Reason"
            name="reason"
            multiline
            rows={3}
            placeholder="Record catalog suitability notes or rejection feedback for the artisan."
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
            <div className={styles.confirmBox} role="region" aria-label="Confirm design decision">
              <p className={styles.confirmText}>
                Confirm{' '}
                {pendingDecision === 'approved'
                  ? `approving "${design.designName}" for the public catalog`
                  : `rejecting "${design.designName}"`}
                ?
              </p>
              <div className={styles.actionRow}>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={isSubmitting}
                  loadingText="Submitting…"
                  onClick={handleConfirmDecision}
                >
                  Confirm {pendingDecision === 'approved' ? 'Approve' : 'Reject'}
                </Button>
                <Button
                  type="button"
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
                type="button"
                variant="secondary"
                size="sm"
                disabled={isSubmitting}
                onClick={() => handleSelectDecision('approved')}
              >
                Approve Design
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() => handleSelectDecision('rejected')}
              >
                Reject Design
              </Button>
            </div>
          )}
        </form>
      </CardBody>
    </Card>
  )
}

export default DesignReviewDetail
