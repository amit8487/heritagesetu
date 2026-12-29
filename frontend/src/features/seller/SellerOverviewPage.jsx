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
import { formatReviewedTimestamp, getVerificationGuidance } from './sellerApi.js'
import styles from './SellerDashboard.module.css'

export function SellerOverviewPage() {
  const { profile, isLoading, error, reload } = useOutletContext()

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

  return (
    <div className={styles.pageStack}>
      <section className={styles.heroBanner} aria-labelledby="seller-overview-heading">
        <div className={styles.heroMeta}>
          <p className={styles.heroEyebrow}>ODOP Artisan Workspace</p>
          <h1 id="seller-overview-heading" className={styles.heroTitle}>
            {profile.name}
          </h1>
          {originLine ? <p className={styles.heroSubtitle}>{originLine}</p> : null}
        </div>

        <div className={styles.heroActions}>
          <SellerStatusBadge status={profile.verificationStatus} />
          <Button
            variant="outline"
            size="sm"
            onClick={reload}
            loading={isLoading}
            loadingText="Refreshing…"
          >
            Refresh Status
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
          <Button as={Link} to="/seller/profile" variant="secondary" size="sm">
            View Full Profile
          </Button>
        </CardFooter>
      </Card>

      <div className={styles.cardsGrid}>
        <Card as="section" accent="forest" interactive>
          <CardHeader
            title="My Profile"
            subtitle="Verified artisan details"
            action={<StatusBadge kind="info" status="approved" label="Live" />}
          />
          <CardBody>
            <p className={styles.moduleSummary}>
              Inspect your workshop name, craft district, personal story, credential
              summary, and administrator verification record.
            </p>
          </CardBody>
          <CardFooter>
            <Button as={Link} to="/seller/profile" variant="secondary" size="sm">
              Open Profile
            </Button>
          </CardFooter>
        </Card>

        <Card as="section" accent="gold">
          <CardHeader
            title="My Products"
            subtitle="Craft offers &amp; evidence"
            action={<StatusBadge kind="info" status="info" label="In Progress" />}
          />
          <CardBody>
            <p className={styles.moduleSummary}>
              Unavailable during the current development phase. Once enabled, you will
              publish craft offers, update pricing/stock, and track product evidence
              reviews here.
            </p>
          </CardBody>
          <CardFooter>
            <Button as={Link} to="/seller/products" variant="outline" size="sm">
              View Module Scope
            </Button>
          </CardFooter>
        </Card>

        <Card as="section" accent="gold">
          <CardHeader
            title="Orders"
            subtitle="Workshop fulfillment"
            action={<StatusBadge kind="info" status="info" label="In Progress" />}
          />
          <CardBody>
            <p className={styles.moduleSummary}>
              Unavailable during the current development phase. Once enabled, incoming
              line items for your craft offers will appear here without exposing buyer
              personal details.
            </p>
          </CardBody>
          <CardFooter>
            <Button as={Link} to="/seller/orders" variant="outline" size="sm">
              View Module Scope
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}

export default SellerOverviewPage
