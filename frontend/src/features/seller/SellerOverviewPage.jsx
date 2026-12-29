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
} from '../../components/ui'
import { SellerAvatar } from './SellerAvatar.jsx'
import { formatReviewedTimestamp, getVerificationGuidance } from './sellerApi.js'
import styles from './SellerDashboard.module.css'

export function SellerOverviewPage() {
  const { profile, isLoading, error, reload, refreshProfile } = useOutletContext()
  const handleCheckStatus = refreshProfile || reload

  if (isLoading && !profile) {
    return (
      <Card as="section" accent="forest" aria-label="Loading seller overview">
        <CardBody>
          <LoadingIndicator label="Loading your workshop profile…" />
        </CardBody>
      </Card>
    )
  }

  if (error && !profile) {
    return (
      <ErrorState
        title="Unable to load workshop overview"
        message={error.message}
        onRetry={reload}
      />
    )
  }

  if (!profile) {
    return (
      <ErrorState
        title="Workshop profile unavailable"
        message="Your seller profile could not be retrieved from the server."
        onRetry={reload}
      />
    )
  }

  const guidance = getVerificationGuidance(
    profile.verificationStatus,
    profile.reviewReason,
  )
  const reviewedLabel = formatReviewedTimestamp(profile.reviewedAt)
  const originLine = [profile.craft, profile.district].filter(Boolean).join(' · ')
  const isApproved = profile.verificationStatus === 'approved'
  const isRejected = profile.verificationStatus === 'rejected'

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
          <SellerStatusBadge status={profile.verificationStatus} />
          <Button
            variant="outline"
            size="sm"
            onClick={handleCheckStatus}
            loading={isLoading}
            loadingText="Checking…"
          >
            {isApproved ? 'Refresh Status' : 'Check Approval Status'}
          </Button>
        </div>
      </section>

      {error ? (
        <ErrorState
          compact
          title="Could not refresh profile"
          message={error.message}
          onRetry={reload}
        />
      ) : null}

      <Card as="section" accent="forest" aria-labelledby="verification-card-heading">
        <CardHeader
          headingId="verification-card-heading"
          title="Account Verification Status"
          subtitle="Live status fetched from your HeritageSetu seller record"
          action={<SellerStatusBadge status={profile.verificationStatus} />}
        />
        <CardBody>
          <div
            className={[
              styles.statusCallout,
              styles[`status${guidance.tone}`] || styles.statuspending,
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
        </CardBody>
        <CardFooter>
          {isApproved ? (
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
                loading={isLoading}
                loadingText="Checking…"
              >
                Check Approval Status
              </Button>
            </>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleCheckStatus}
              loading={isLoading}
              loadingText="Checking…"
            >
              Check Approval Status
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  )
}

export default SellerOverviewPage
