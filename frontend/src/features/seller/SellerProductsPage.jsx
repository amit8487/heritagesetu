import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ErrorState,
  LoadingIndicator,
  SellerStatusBadge,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import {
  OFFER_STATUS_FILTERS,
  fetchCatalogDesigns,
  fetchSellerOffers,
} from './sellerApi.js'
import dashStyles from './SellerDashboard.module.css'
import { SellerOfferCard } from './SellerOfferCard.jsx'
import styles from './SellerProductsPage.module.css'

const PAGE_LIMIT = 20

const VISIBILITY_FILTERS = [
  { value: '', label: 'All Listings' },
  { value: 'true', label: 'Listed' },
  { value: 'false', label: 'Delisted' },
]

export function SellerProductsPage() {
  const { profile } = useOutletContext()
  const location = useLocation()
  const navigate = useNavigate()

  const [statusFilter, setStatusFilter] = useState('')
  const [visibilityFilter, setVisibilityFilter] = useState('')
  const [localFeedback, setLocalFeedback] = useState('')
  const [offset, setOffset] = useState(0)
  const [refreshTick, setRefreshTick] = useState(0)

  const [offersData, setOffersData] = useState({
    total: 0,
    limit: PAGE_LIMIT,
    offset: 0,
    items: [],
  })
  const [offersLoading, setOffersLoading] = useState(true)
  const [offersError, setOffersError] = useState(null)

  const [designs, setDesigns] = useState([])

  const requestSeqRef = useRef(0)

  const isApproved = profile?.verificationStatus === 'approved'
  const routeFeedback =
    typeof location.state?.feedback === 'string' ? location.state.feedback : ''
  const activeFeedback = localFeedback || routeFeedback

  useEffect(() => {
    const controller = new AbortController()
    const seq = ++requestSeqRef.current

    fetchSellerOffers({
      limit: PAGE_LIMIT,
      offset,
      status: statusFilter || undefined,
      isListed:
        visibilityFilter === 'true'
          ? true
          : visibilityFilter === 'false'
            ? false
            : undefined,
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setOffersData(result)
          setOffersError(null)
          setOffersLoading(false)
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.isAborted) return
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setOffersError({
            status: err instanceof ApiError ? err.status : 0,
            message:
              err instanceof ApiError
                ? err.message
                : 'Unable to load your product offers right now.',
          })
          setOffersLoading(false)
        }
      })

    return () => controller.abort()
  }, [offset, statusFilter, visibilityFilter, refreshTick])

  useEffect(() => {
    const controller = new AbortController()

    fetchCatalogDesigns({ signal: controller.signal })
      .then((list) => {
        if (!controller.signal.aborted) {
          setDesigns(list)
        }
      })
      .catch(() => {
        // Non-blocking fallback to Design #<id>
      })

    return () => controller.abort()
  }, [])

  const designMap = useMemo(() => {
    const map = new Map()
    for (const d of designs) {
      map.set(d.designId, d)
    }
    return map
  }, [designs])

  const triggerOffersReload = useCallback(() => {
    setOffersLoading(true)
    setOffersError(null)
    setRefreshTick((prev) => prev + 1)
  }, [])

  function handleDismissFeedback() {
    setLocalFeedback('')
    if (location.state?.feedback) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }

  function handleOfferUpdated(_updatedOffer, feedbackMessage) {
    if (feedbackMessage) {
      setLocalFeedback(feedbackMessage)
    }
    triggerOffersReload()
  }

  function handleFilterChange(nextStatus) {
    if (nextStatus === statusFilter) return
    setOffersLoading(true)
    setOffersError(null)
    setStatusFilter(nextStatus)
    setOffset(0)
  }

  function handleVisibilityFilterChange(nextVisibility) {
    if (nextVisibility === visibilityFilter) return
    setOffersLoading(true)
    setOffersError(null)
    setVisibilityFilter(nextVisibility)
    setOffset(0)
  }

  function handleClearFilters() {
    setOffersLoading(true)
    setOffersError(null)
    setStatusFilter('')
    setVisibilityFilter('')
    setOffset(0)
  }

  function handlePageChange(nextOffset) {
    setOffersLoading(true)
    setOffersError(null)
    setOffset(nextOffset)
  }

  const rangeStart = offersData.total === 0 ? 0 : offersData.offset + 1
  const rangeEnd = Math.min(
    offersData.offset + offersData.items.length,
    offersData.total,
  )
  const hasPrev = offersData.offset > 0
  const hasNext = offersData.offset + offersData.limit < offersData.total

  return (
    <div className={styles.pageStack}>
      <Card as="section" accent="forest" aria-labelledby="seller-products-heading">
        <CardHeader
          headingAs="h1"
          headingId="seller-products-heading"
          title="My Products &amp; Offers"
          subtitle="Manage your craft offers and inspect product-level evidence review status"
          action={
            <div className={dashStyles.headerActions}>
              {profile ? (
                <SellerStatusBadge status={profile.verificationStatus} />
              ) : null}
              {isApproved ? (
                <Button as={Link} to="/seller/offers/new" variant="secondary" size="sm">
                  + Create Offer
                </Button>
              ) : (
                <Button variant="secondary" size="sm" disabled>
                  + Create Offer
                </Button>
              )}
            </div>
          }
        />

        <CardBody>
          {!isApproved && profile ? (
            <div className={dashStyles.warningBanner} role="status">
              <strong>
                {profile.verificationStatus === 'rejected'
                  ? 'Account verification rejected:'
                  : 'Account verification pending:'}
              </strong>{' '}
              Only approved sellers can publish new product offers.
              {profile.verificationStatus === 'rejected' && profile.reviewReason
                ? ` Reviewer note: ${profile.reviewReason}`
                : ' You can still inspect your existing offers below.'}
            </div>
          ) : null}

          <div className={dashStyles.phaseBanner} role="note">
            Seller account approval is separate from individual product evidence
            review, and demo-reviewed evidence is not government certification.
          </div>

          {activeFeedback ? (
            <div
              className={`${dashStyles.successBanner} ${styles.feedbackBanner}`}
              role="status"
              aria-live="polite"
            >
              <span>{activeFeedback}</span>
              <button
                type="button"
                className={styles.feedbackDismiss}
                aria-label="Dismiss confirmation"
                onClick={handleDismissFeedback}
              >
                ✕
              </button>
            </div>
          ) : null}
        </CardBody>
      </Card>

      <div className={styles.toolbar}>
        <div className={styles.filtersStack}>
          <div
            className={styles.filterGroup}
            role="group"
            aria-label="Filter offers by listing visibility"
          >
            {VISIBILITY_FILTERS.map((filter) => {
              const active = visibilityFilter === filter.value
              return (
                <button
                  key={filter.value || 'all-listings'}
                  type="button"
                  className={[
                    styles.filterButton,
                    active ? styles.filterButtonActive : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-pressed={active}
                  onClick={() => handleVisibilityFilterChange(filter.value)}
                >
                  {filter.label}
                </button>
              )
            })}
          </div>

          <div
            className={styles.filterGroup}
            role="group"
            aria-label="Filter offers by evidence status"
          >
            {OFFER_STATUS_FILTERS.map((filter) => {
              const active = statusFilter === filter.value
              return (
                <button
                  key={filter.value || 'all'}
                  type="button"
                  className={[
                    styles.filterButton,
                    active ? styles.filterButtonActive : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-pressed={active}
                  onClick={() => handleFilterChange(filter.value)}
                >
                  {filter.label}
                </button>
              )
            })}
          </div>
        </div>

        {!offersLoading && !offersError && offersData.total > 0 ? (
          <p className={styles.rangeText} aria-live="polite">
            Showing {rangeStart}–{rangeEnd} of {offersData.total} offers
          </p>
        ) : null}
      </div>

      {offersLoading ? (
        <Card as="section" aria-label="Loading offers">
          <CardBody>
            <LoadingIndicator label="Loading your craft offers…" />
          </CardBody>
        </Card>
      ) : offersError ? (
        <ErrorState
          title={
            offersError.status === 401
              ? 'Session expired'
              : 'Unable to load your offers'
          }
          message={offersError.message}
          onRetry={offersError.status === 401 ? undefined : triggerOffersReload}
          action={
            offersError.status === 401 ? (
              <Button as={Link} to="/seller/login" variant="outline" size="sm">
                Sign in again
              </Button>
            ) : null
          }
        />
      ) : offersData.items.length === 0 ? (
        statusFilter || visibilityFilter ? (
          <EmptyState
            title="No offers match the selected filters."
            description="Try clearing the active visibility or evidence filters to view all workshop offers."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={handleClearFilters}
              >
                Clear Filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="You have not created any product offers yet."
            description={
              isApproved
                ? 'Publish your first craft offer to link it to an ODOP design and generate a provenance record.'
                : 'Once an administrator approves your seller account, you will be able to publish new craft offers here.'
            }
            action={
              isApproved ? (
                <Button as={Link} to="/seller/offers/new" variant="secondary" size="sm">
                  + Create Offer
                </Button>
              ) : null
            }
          />
        )
      ) : (
        <>
          <div className={styles.offersGrid}>
            {offersData.items.map((offer) => (
              <SellerOfferCard
                key={offer.offerId}
                offer={offer}
                design={designMap.get(offer.designId)}
                canManageVisibility={isApproved}
                onOfferUpdated={handleOfferUpdated}
              />
            ))}
          </div>

          <div className={styles.paginationBar}>
            <p className={styles.rangeText}>
              Showing {rangeStart}–{rangeEnd} of {offersData.total} offers
            </p>
            <div className={styles.paginationActions}>
              <Button
                variant="outline"
                size="sm"
                disabled={!hasPrev}
                onClick={() =>
                  handlePageChange(Math.max(0, offersData.offset - offersData.limit))
                }
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!hasNext}
                onClick={() =>
                  handlePageChange(offersData.offset + offersData.limit)
                }
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default SellerProductsPage
