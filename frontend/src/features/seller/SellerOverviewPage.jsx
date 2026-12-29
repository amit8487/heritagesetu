import { Link, useOutletContext } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  ErrorState,
  LoadingIndicator,
  SellerStatusBadge,
  StatusBadge,
} from '../../components/ui'
import { SellerAvatar } from './SellerAvatar.jsx'
import {
  SELLER_STATUS_UNVERIFIED_MESSAGE,
  formatReviewedTimestamp,
  getVerificationGuidance,
  isKnownSellerStatus,
} from './sellerApi.js'
import styles from './SellerDashboard.module.css'

export function SellerOverviewPage() {
  const {
    profile,
    isLoading,
    isRefreshing,
    error,
    reload,
    refreshProfile,
  } = useOutletContext()
  const handleCheckStatus = refreshProfile || reload
  const isBusy = isLoading || isRefreshing

  if (isLoading && !profile) {
    return (
      <Card as="section" accent="forest" aria-label="Loading seller overview">
        <CardBody>
          <LoadingIndicator label="Verifying seller status…" />
        </CardBody>
      </Card>
    )
  }

  if (!profile) {
    return (
      <ErrorState
        title="Verification Status Unavailable"
        message={SELLER_STATUS_UNVERIFIED_MESSAGE}
        onRetry={handleCheckStatus}
        action={
          <Button as={Link} to="/seller/profile" variant="outline" size="sm">
            View My Profile
          </Button>
        }
      />
    )
  }

  const hasVerificationError =
    Boolean(error) || !isKnownSellerStatus(profile.verificationStatus)
  const effectiveStatus = hasVerificationError
    ? 'unknown'
    : profile.verificationStatus

  const guidance = getVerificationGuidance(effectiveStatus, profile.reviewReason)
  const reviewedLabel = formatReviewedTimestamp(profile.reviewedAt)
  const originLine = [profile.craft, profile.district].filter(Boolean).join(' · ')
  const isApproved = effectiveStatus === 'approved'
  const isRejected = effectiveStatus === 'rejected'

  return (
    <div className={styles.pageStack}>
      <section className={styles.heroBanner} aria-labelledby="seller-overview-heading">
        <div className={styles.heroIdentity}>
          <SellerAvatar
            name={profile.name}
            email={profile.email}
            imageUrl={profile.profileImageUrl}
            size="xl"
            ring
          />
          <div className={styles.heroMeta}>
            <p className={styles.heroEyebrow}>ODOP Artisan Workspace</p>
            <h1 id="seller-overview-heading" className={styles.heroTitle}>
              {profile.name}
            </h1>
            {originLine ? <p className={styles.heroSubtitle}>{originLine}</p> : null}
          </div>
        </div>

        <div className={styles.heroActions}>
          {hasVerificationError ? (
            <StatusBadge
              kind="rejected"
              status="rejected"
              label="Status Unconfirmed"
            />
          ) : (
            <SellerStatusBadge status={effectiveStatus} />
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleCheckStatus}
            loading={isBusy}
            loadingText={hasVerificationError ? 'Retrying…' : 'Checking…'}
          >
            {hasVerificationError
              ? 'Retry'
              : isApproved
                ? 'Refresh Status'
                : 'Check Approval Status'}
          </Button>
        </div>
      </section>

      <Card as="section" accent="forest" aria-labelledby="verification-card-heading">
        <CardHeader
          headingId="verification-card-heading"
          title="Account Verification Status"
          subtitle="Live status fetched from GET /seller/me"
          action={
            hasVerificationError ? (
              <StatusBadge
                kind="rejected"
                status="rejected"
                label="Status Unconfirmed"
              />
            ) : (
              <SellerStatusBadge status={effectiveStatus} />
            )
          }
        />
        <CardBody>
          {hasVerificationError ? (
            <ErrorState
              compact
              title="Unable to verify seller status"
              message={SELLER_STATUS_UNVERIFIED_MESSAGE}
              onRetry={handleCheckStatus}
            />
          ) : (
            <div
              className={[
                styles.statusCallout,
                styles[`status${guidance.tone}`] || styles.statusunknown,
              ].join(' ')}
              role="status"
            >
              <div className={styles.statusHeader}>
                <h3 className={styles.statusHeading}>{guidance.heading}</h3>
                {reviewedLabel ? (
                  <span className={styles.statusNote}>Reviewed {reviewedLabel}</span>
                ) : null}
              </div>
              <p className={styles.statusText}>{guidance.summary}</p>
              <p className={styles.statusNote}>{guidance.note}</p>
            </div>
          )}
        </CardBody>
        <CardFooter>
          {hasVerificationError ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleCheckStatus}
                loading={isBusy}
                loadingText="Retrying…"
              >
                Retry
              </Button>
              <Button as={Link} to="/seller/profile" variant="outline" size="sm">
                View My Profile
              </Button>
            </>
          ) : isApproved ? (
            <Button as={Link} to="/seller/profile" variant="secondary" size="sm">
              View Full Profile
            </Button>
          ) : isRejected ? (
            <>
              <Button as={Link} to="/seller/profile" variant="secondary" size="sm">
                Update Profile &amp; Reapply
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCheckStatus}
                loading={isBusy}
                loadingText="Checking…"
              >
                Check Approval Status
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleCheckStatus}
                loading={isBusy}
                loadingText="Checking…"
              >
                Check Approval Status
              </Button>
              <Button as={Link} to="/seller/profile" variant="outline" size="sm">
                View My Profile
              </Button>
            </>
          )}
        </CardFooter>
      </Card>
    </div>
  )
}

export default SellerOverviewPage
