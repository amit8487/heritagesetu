import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  EmptyState,
  ErrorState,
  LoadingIndicator,
  SellerStatusBadge,
  StatusBadge,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import {
  ORDER_STATUS_FILTERS,
  fetchSellerOrders,
  formatInr,
  formatReviewedTimestamp,
} from './sellerApi.js'
import dashStyles from './SellerDashboard.module.css'
import styles from './SellerOrdersPage.module.css'

function renderOrderStatusBadge(orderStatus) {
  if (orderStatus === 'cancelled') {
    return <StatusBadge kind="rejected" status="rejected" label="Cancelled" />
  }
  return <StatusBadge kind="approved" status="approved" label="Placed" />
}

export function SellerOrdersPage() {
  const { profile } = useOutletContext()

  const [ordersData, setOrdersData] = useState({ artisanPublicId: '', items: [] })
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [statusFilter, setStatusFilter] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  const requestSeqRef = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    const seq = ++requestSeqRef.current

    fetchSellerOrders({ signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setOrdersData(result)
          setError(null)
          setIsLoading(false)
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.isAborted) return
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setError({
            status: err instanceof ApiError ? err.status : 0,
            message:
              err instanceof ApiError
                ? err.message
                : 'Unable to load seller orders. Please try again.',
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

  const filteredItems = useMemo(() => {
    if (!statusFilter) return ordersData.items
    return ordersData.items.filter((item) => item.orderStatus === statusFilter)
  }, [ordersData.items, statusFilter])

  const isApproved = profile?.verificationStatus === 'approved'
  const totalCount = ordersData.items.length
  const visibleCount = filteredItems.length

  return (
    <div className={styles.pageStack}>
      <Card as="section" accent="forest" aria-labelledby="seller-orders-heading">
        <CardHeader
          headingAs="h1"
          headingId="seller-orders-heading"
          title="Orders"
          subtitle="View customer order line items placed for your craft offers."
          action={
            <div className={dashStyles.headerActions}>
              {profile ? (
                <SellerStatusBadge status={profile.verificationStatus} />
              ) : null}
              <Button
                variant="secondary"
                size="sm"
                onClick={handleRefresh}
                disabled={isLoading}
                loading={isLoading}
                loadingText="Refreshing…"
              >
                Refresh
              </Button>
            </div>
          }
        />

        <CardBody>
          {profile && !isApproved ? (
            <div className={dashStyles.warningBanner} role="status">
              <strong>
                {profile.verificationStatus === 'rejected'
                  ? 'Account verification rejected:'
                  : 'Account verification pending:'}
              </strong>{' '}
              New orders occur once your seller account is approved and your craft
              offers are published. Any historical order line items for your workshop
              still appear below.
            </div>
          ) : null}

          <div className={dashStyles.phaseBanner} role="note">
            Only seller-owned order line items are displayed here. Customer personal
            details (PII) are intentionally omitted to protect buyer privacy.
          </div>
        </CardBody>
      </Card>

      <div className={styles.toolbar}>
        <div
          className={styles.filterGroup}
          role="group"
          aria-label="Filter order items by status"
        >
          {ORDER_STATUS_FILTERS.map((filter) => {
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
                onClick={() => setStatusFilter(filter.value)}
              >
                {filter.label}
              </button>
            )
          })}
        </div>

        {!isLoading && !error ? (
          <p className={styles.countText} aria-live="polite">
            {statusFilter
              ? `Showing ${visibleCount} of ${totalCount} order item${totalCount === 1 ? '' : 's'}`
              : `Showing ${totalCount} order item${totalCount === 1 ? '' : 's'}`}
          </p>
        ) : null}
      </div>

      {isLoading ? (
        <Card as="section" aria-label="Loading seller orders">
          <CardBody>
            <LoadingIndicator label="Loading workshop order items…" />
          </CardBody>
        </Card>
      ) : error ? (
        <ErrorState
          title={
            error.status === 401
              ? 'Session expired'
              : 'Unable to load seller orders'
          }
          message={error.message}
          onRetry={error.status === 401 ? undefined : handleRefresh}
          action={
            error.status === 401 ? (
              <Button as={Link} to="/seller/login" variant="outline" size="sm">
                Sign in again
              </Button>
            ) : null
          }
        />
      ) : totalCount === 0 ? (
        <EmptyState
          title="No orders have been placed for your offers yet."
          description={
            isApproved
              ? 'When buyers order your published craft offers, their line items will appear here.'
              : 'New orders will appear here after your account is approved and offers are published.'
          }
          action={
            <Button as={Link} to="/seller/products" variant="secondary" size="sm">
              Manage My Products
            </Button>
          }
        />
      ) : visibleCount === 0 ? (
        <EmptyState
          title="No order items match the selected status."
          description="Clear the status filter to view all order items for your workshop."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStatusFilter('')}
            >
              Clear Filter
            </Button>
          }
        />
      ) : (
        <>
          <Card as="section" padding="none" className={styles.desktopCard}>
            <div className={styles.tableWrap}>
              <table className={styles.ordersTable}>
                <thead>
                  <tr>
                    <th scope="col">Offer &amp; IDs</th>
                    <th scope="col">Status</th>
                    <th scope="col" className={styles.numHeader}>
                      Qty
                    </th>
                    <th scope="col" className={styles.numHeader}>
                      Unit Price
                    </th>
                    <th scope="col" className={styles.numHeader}>
                      Line Total
                    </th>
                    <th scope="col">Placed</th>
                    <th scope="col">Offer</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => {
                    const placedLabel = formatReviewedTimestamp(item.createdAt)
                    return (
                      <tr key={item.itemId}>
                        <td>
                          <p className={styles.offerTitle}>{item.offerTitle}</p>
                          <p className={styles.idMeta}>
                            Order #{item.orderId} · Offer #{item.offerId}
                          </p>
                        </td>
                        <td>{renderOrderStatusBadge(item.orderStatus)}</td>
                        <td className={styles.numCell}>{item.quantity}</td>
                        <td className={styles.numCell}>
                          {formatInr(item.unitPriceInr)}
                        </td>
                        <td className={`${styles.numCell} ${styles.lineTotal}`}>
                          {formatInr(item.lineTotalInr)}
                        </td>
                        <td className={styles.dateCell}>
                          {placedLabel || '—'}
                        </td>
                        <td>
                          <Link className={styles.productLink} to="/seller/products">
                            My Products →
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <div className={styles.mobileList}>
            {filteredItems.map((item) => {
              const placedLabel = formatReviewedTimestamp(item.createdAt)
              return (
                <Card
                  key={item.itemId}
                  as="article"
                  accent="forest"
                  aria-label={`${item.offerTitle} Order ${item.orderId}`}
                >
                  <CardHeader
                    title={item.offerTitle}
                    subtitle={`Order #${item.orderId} · Offer #${item.offerId}`}
                    action={renderOrderStatusBadge(item.orderStatus)}
                  />
                  <CardBody>
                    <dl className={styles.cardMetaGrid}>
                      <div className={styles.metaItem}>
                        <dt className={styles.metaLabel}>Quantity</dt>
                        <dd className={styles.metaValue}>Qty: {item.quantity}</dd>
                      </div>

                      <div className={styles.metaItem}>
                        <dt className={styles.metaLabel}>Unit Price</dt>
                        <dd className={styles.metaValue}>
                          {formatInr(item.unitPriceInr)}
                        </dd>
                      </div>

                      <div className={styles.metaItem}>
                        <dt className={styles.metaLabel}>Line Total</dt>
                        <dd className={`${styles.metaValue} ${styles.lineTotal}`}>
                          {formatInr(item.lineTotalInr)}
                        </dd>
                      </div>

                      <div className={styles.metaItem}>
                        <dt className={styles.metaLabel}>Placed</dt>
                        <dd className={styles.metaValue}>
                          {placedLabel || '—'}
                        </dd>
                      </div>
                    </dl>
                  </CardBody>
                  <CardFooter>
                    <Link className={styles.productLink} to="/seller/products">
                      View in My Products →
                    </Link>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

export default SellerOrdersPage
