import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  ErrorState,
  LoadingIndicator,
  StatusBadge,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import styles from './AdminDashboard.module.css'
import { DesignReviewQueue } from './DesignReviewQueue.jsx'
import {
  fetchPendingDesigns,
  fetchPendingOffers,
  fetchPendingSellers,
} from './adminApi.js'

export function AdminDashboardPage() {
  const [counts, setCounts] = useState({ sellers: 0, offers: 0, designs: 0 })
  const [activeView, setActiveView] = useState('overview') // 'overview' | 'designs'
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const seqRef = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    const seq = ++seqRef.current

    Promise.all([
      fetchPendingSellers({ signal: controller.signal }),
      fetchPendingOffers({ limit: 1, offset: 0, signal: controller.signal }),
      fetchPendingDesigns({ limit: 1, offset: 0, signal: controller.signal }),
    ])
      .then(([sellersList, offersPage, designsPage]) => {
        if (!controller.signal.aborted && seq === seqRef.current) {
          setCounts({
            sellers: sellersList.length,
            offers: offersPage.total,
            designs: designsPage.total,
          })
          setError(null)
          setIsLoading(false)
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.isAborted) return
        if (!controller.signal.aborted && seq === seqRef.current) {
          setError({
            status: err instanceof ApiError ? err.status : 0,
            message:
              err instanceof ApiError
                ? err.message
                : 'Unable to load admin verification queues.',
          })
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [refreshTick])

  const handleRefresh = useCallback(() => {
    setIsLoading(true)
    setError(null)
    setRefreshTick((prev) => prev + 1)
  }, [])

  const handleDesignCountChange = useCallback((nextTotal) => {
    setCounts((prev) =>
      prev.designs === nextTotal ? prev : { ...prev, designs: nextTotal },
    )
  }, [])

  return (
    <div className={styles.pageStack}>
      <Card as="section" accent="terracotta" aria-labelledby="admin-overview-heading">
        <CardHeader
          headingAs="h1"
          headingId="admin-overview-heading"
          title="Admin Verification Console"
          subtitle="Independent queues for artisan seller approvals, submitted craft designs, and product evidence reviews"
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRefresh}
              disabled={isLoading}
              loading={isLoading}
              loadingText="Refreshing…"
            >
              Refresh Queues
            </Button>
          }
        />
        <CardBody>
          <div className={styles.guidelineBanner} role="note">
            <strong>Verification Boundary:</strong> Seller account approval, submitted
            craft design approval, and individual product evidence verification are
            three separate checks. Approving a design adds it to the public craft
            catalog without auto-verifying its offer evidence.
          </div>

          <div
            className={styles.tabBar}
            role="tablist"
            aria-label="Verification console views"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'overview'}
              className={[
                styles.tabButton,
                activeView === 'overview' ? styles.tabButtonActive : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setActiveView('overview')}
            >
              Overview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'designs'}
              className={[
                styles.tabButton,
                activeView === 'designs' ? styles.tabButtonActive : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setActiveView('designs')}
            >
              Pending Designs ({counts.designs})
            </button>
          </div>
        </CardBody>
      </Card>

      {activeView === 'designs' ? (
        <DesignReviewQueue onCountChange={handleDesignCountChange} />
      ) : isLoading ? (
        <Card as="section" aria-label="Loading queue counts">
          <CardBody>
            <LoadingIndicator label="Loading pending verification counts…" />
          </CardBody>
        </Card>
      ) : error ? (
        <ErrorState
          title={
            error.status === 401
              ? 'Session expired'
              : 'Unable to load verification queues'
          }
          message={error.message}
          onRetry={error.status === 401 ? undefined : handleRefresh}
          action={
            error.status === 401 ? (
              <Button as={Link} to="/admin/login" variant="outline" size="sm">
                Sign in again
              </Button>
            ) : null
          }
        />
      ) : (
        <div className={styles.overviewGrid}>
          <Card as="section" accent="forest" interactive>
            <CardHeader
              title="Seller Verification Queue"
              subtitle="Workshop identities &amp; credentials"
              action={
                <StatusBadge
                  kind="seller"
                  status="pending"
                  label={`Pending Sellers (${counts.sellers})`}
                />
              }
            />
            <CardBody>
              <p className={styles.countMetric}>
                {counts.sellers} pending seller{counts.sellers === 1 ? '' : 's'}
              </p>
              <p className={styles.summaryCopy}>
                Inspect artisan workshop stories, craft districts, and credential
                summaries before approving or rejecting seller accounts.
              </p>
            </CardBody>
            <CardFooter>
              <Button as={Link} to="/admin/sellers" variant="secondary" size="sm">
                Open Seller Queue
              </Button>
            </CardFooter>
          </Card>

          <Card as="section" accent="gold" interactive>
            <CardHeader
              title="Product Evidence Queue"
              subtitle="Offer-level synthetic evidence"
              action={
                <StatusBadge
                  kind="evidence"
                  status="pending"
                  label={`Pending Product Evidence (${counts.offers})`}
                />
              }
            />
            <CardBody>
              <p className={styles.countMetric}>
                {counts.offers} pending offer{counts.offers === 1 ? '' : 's'}
              </p>
              <p className={styles.summaryCopy}>
                Inspect individual product offer evidence summaries, materials, and
                provenance links to mark offers demo-reviewed or rejected.
              </p>
            </CardBody>
            <CardFooter>
              <Button as={Link} to="/admin/offers" variant="secondary" size="sm">
                Open Offer Evidence Queue
              </Button>
            </CardFooter>
          </Card>

          <Card as="section" accent="terracotta" interactive>
            <CardHeader
              title="Pending Designs Queue"
              subtitle="Seller-proposed craft designs"
              action={
                <StatusBadge
                  kind="seller"
                  status="pending"
                  label={`Pending Designs (${counts.designs})`}
                />
              }
            />
            <CardBody>
              <p className={styles.countMetric}>
                {counts.designs} pending design{counts.designs === 1 ? '' : 's'}
              </p>
              <p className={styles.summaryCopy}>
                Review seller-proposed craft designs before publishing them to the
                public craft catalog.
              </p>
            </CardBody>
            <CardFooter>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setActiveView('designs')}
              >
                Review Pending Designs
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}
    </div>
  )
}

export default AdminDashboardPage
