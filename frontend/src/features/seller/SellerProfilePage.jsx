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
import { formatReviewedTimestamp, getVerificationGuidance } from './sellerApi.js'
import styles from './SellerDashboard.module.css'

export function SellerProfilePage() {
  const { profile, isLoading, error, reload } = useOutletContext()

  if (isLoading && !profile) {
    return (
      <Card as="section" accent="forest" aria-label="Loading seller profile">
        <CardBody>
          <LoadingIndicator label="Loading workshop profile…" />
        </CardBody>
      </Card>
    )
  }

  if (error && !profile) {
    return (
      <ErrorState
        title="Unable to load your profile"
        message={error.message}
        onRetry={reload}
      />
    )
  }

  if (!profile) {
    return (
      <ErrorState
        title="Profile not available"
        message="No seller profile details were returned by the server."
        onRetry={reload}
      />
    )
  }

  const guidance = getVerificationGuidance(
    profile.verificationStatus,
    profile.reviewReason,
  )
  const reviewedLabel = formatReviewedTimestamp(profile.reviewedAt)

  return (
    <div className={styles.pageStack}>
      <Card as="section" accent="forest" aria-labelledby="seller-profile-heading">
        <CardHeader
          headingAs="h1"
          headingId="seller-profile-heading"
          title="My Workshop Profile"
          subtitle="Authenticated details returned by GET /seller/me"
          action={<SellerStatusBadge status={profile.verificationStatus} />}
        />

        <CardBody>
          <div className={styles.phaseBanner} role="note">
            Profile editing is unavailable in this foundation phase. Values below are
            read directly from your backend account record.
          </div>

          {error ? (
            <ErrorState
              compact
              title="Refresh failed"
              message={error.message}
              onRetry={reload}
            />
          ) : null}

          <dl className={styles.detailList}>
            <div className={styles.detailItem}>
              <dt className={styles.detailLabel}>Workshop / Artisan Name</dt>
              <dd className={styles.detailValue}>{profile.name}</dd>
            </div>

            <div className={styles.detailItem}>
              <dt className={styles.detailLabel}>Account Email</dt>
              <dd className={styles.detailValue}>
                {profile.email || <span className={styles.detailMuted}>Not provided</span>}
              </dd>
            </div>

            <div className={styles.detailItem}>
              <dt className={styles.detailLabel}>District</dt>
              <dd className={styles.detailValue}>
                {profile.district || <span className={styles.detailMuted}>Not provided</span>}
              </dd>
            </div>

            <div className={styles.detailItem}>
              <dt className={styles.detailLabel}>Primary Craft</dt>
              <dd className={styles.detailValue}>
                {profile.craft || <span className={styles.detailMuted}>Not provided</span>}
              </dd>
            </div>

            <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
              <dt className={styles.detailLabel}>Artisan Public ID (UUID)</dt>
              <dd className={styles.detailValue}>
                {profile.publicId ? (
                  <code className={styles.monoId}>{profile.publicId}</code>
                ) : (
                  <span className={styles.detailMuted}>Unavailable</span>
                )}
              </dd>
            </div>

            <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
              <dt className={styles.detailLabel}>Personal / Workshop Story</dt>
              <dd className={styles.detailValue}>
                {profile.personalStory ? (
                  profile.personalStory
                ) : (
                  <span className={styles.detailMuted}>
                    No workshop story added yet.
                  </span>
                )}
              </dd>
            </div>

            <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
              <dt className={styles.detailLabel}>Credential Summary</dt>
              <dd className={styles.detailValue}>
                {profile.credentialSummary ? (
                  profile.credentialSummary
                ) : (
                  <span className={styles.detailMuted}>
                    No credential summary provided.
                  </span>
                )}
              </dd>
            </div>
          </dl>
        </CardBody>

        <CardFooter>
          <Button
            variant="secondary"
            size="sm"
            onClick={reload}
            loading={isLoading}
            loadingText="Refreshing…"
          >
            Refresh Profile
          </Button>
          <Button as={Link} to="/seller" variant="outline" size="sm">
            Back to Overview
          </Button>
        </CardFooter>
      </Card>

      <Card as="section" accent="gold" aria-labelledby="seller-review-heading">
        <CardHeader
          headingId="seller-review-heading"
          title="Verification &amp; Review Record"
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
            <h3 className={styles.statusHeading}>{guidance.heading}</h3>
            <p className={styles.statusText}>{guidance.summary}</p>
            <p className={styles.statusNote}>{guidance.note}</p>
          </div>

          <dl className={styles.detailList}>
            <div className={styles.detailItem}>
              <dt className={styles.detailLabel}>Last Reviewed</dt>
              <dd className={styles.detailValue}>
                {reviewedLabel || (
                  <span className={styles.detailMuted}>Not yet reviewed</span>
                )}
              </dd>
            </div>

            <div className={styles.detailItem}>
              <dt className={styles.detailLabel}>Reviewer Reason</dt>
              <dd className={styles.detailValue}>
                {profile.reviewReason || (
                  <span className={styles.detailMuted}>No review note recorded</span>
                )}
              </dd>
            </div>
          </dl>
        </CardBody>
      </Card>
    </div>
  )
}

export default SellerProfilePage
