import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  Button,
  EmptyState,
  ErrorState,
  StatusBadge,
} from '../../../components/ui'
import {
  fetchArtisanByPublicId,
  fetchOfferById,
} from '../services/consumerCatalogService.js'
import { fetchOrderById } from '../services/consumerOrderService.js'
import styles from './OrderDetailPage.module.css'

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

function formatPriceInr(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return 'Amount unavailable'
  }
  return INR_FORMATTER.format(amount)
}

function formatOrderTimestamp(isoString) {
  if (!isoString) return ''
  const parsed = new Date(isoString)
  if (Number.isNaN(parsed.getTime())) return isoString
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed)
}

function resolveOrderStatusBadge(status) {
  if (status === 'cancelled') {
    return { toneStatus: 'rejected', label: 'Cancelled' }
  }
  if (status === 'placed') {
    return { toneStatus: 'approved', label: 'Placed' }
  }
  return {
    toneStatus: 'info',
    label: status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Placed',
  }
}

function OrderDetailSkeleton() {
  return (
    <div
      className={styles.page}
      role="status"
      aria-label="Loading order details"
    >
      <div className={styles.skeletonBreadcrumb} />
      <div className={styles.layoutGrid}>
        <div className={styles.skeletonSummary} />
        <div className={styles.skeletonItems} />
      </div>
      <span className="sr-only">Loading order details…</span>
    </div>
  )
}

function OrderDetailContent({ orderId }) {
  const location = useLocation()
  const [order, setOrder] = useState(null)
  const [status, setStatus] = useState('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSessionExpired, setIsSessionExpired] = useState(false)
  const [reloadCount, setReloadCount] = useState(0)

  const [offerDetails, setOfferDetails] = useState({})
  const [artisanProfiles, setArtisanProfiles] = useState({})

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [orderId])

  useEffect(() => {
    if (!order?.order_id) return undefined
    const previousTitle = document.title
    document.title = `Order #${order.order_id} — HeritageSetu`
    return () => {
      document.title = previousTitle
    }
  }, [order?.order_id])

  const handleRetry = useCallback(() => {
    setStatus('loading')
    setErrorMessage('')
    setIsSessionExpired(false)
    setReloadCount((count) => count + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    fetchOrderById(orderId, { signal: controller.signal })
      .then((loadedOrder) => {
        setOrder(loadedOrder)
        setStatus('ready')
        setErrorMessage('')
        setIsSessionExpired(false)

        // Best-effort parallel enrichment per line item; 404 or missing offer fails silently
        const offerIds = [
          ...new Set(loadedOrder.items.map((item) => item.offer_id).filter(Boolean)),
        ]
        const artisanIds = [
          ...new Set(
            loadedOrder.items.map((item) => item.artisan_public_id).filter(Boolean),
          ),
        ]

        if (offerIds.length > 0) {
          Promise.allSettled(
            offerIds.map((id) =>
              fetchOfferById(id, { signal: controller.signal }).then((offer) => ({
                id,
                offer,
              })),
            ),
          ).then((results) => {
            if (controller.signal.aborted) return
            const nextMap = {}
            for (const res of results) {
              if (res.status === 'fulfilled' && res.value?.offer) {
                nextMap[res.value.id] = res.value.offer
              }
            }
            if (Object.keys(nextMap).length > 0) {
              setOfferDetails(nextMap)
            }
          })
        }

        if (artisanIds.length > 0) {
          Promise.allSettled(
            artisanIds.map((pubId) =>
              fetchArtisanByPublicId(pubId, { signal: controller.signal }).then(
                (profile) => ({ pubId, profile }),
              ),
            ),
          ).then((results) => {
            if (controller.signal.aborted) return
            const nextMap = {}
            for (const res of results) {
              if (res.status === 'fulfilled' && res.value?.profile) {
                nextMap[res.value.pubId] = res.value.profile
              }
            }
            if (Object.keys(nextMap).length > 0) {
              setArtisanProfiles(nextMap)
            }
          })
        }
      })
      .catch((error) => {
        if (error?.isAborted) return
        if (error?.status === 401 || error?.code === 'UNAUTHORIZED') {
          setIsSessionExpired(true)
          setErrorMessage(
            'Your session has expired. Please sign in again to inspect this order.',
          )
          setStatus('error')
          return
        }
        if (
          error?.status === 404 ||
          error?.status === 403 ||
          error?.code === 'NOT_FOUND'
        ) {
          setOrder(null)
          setStatus('not_found')
          return
        }
        setIsSessionExpired(false)
        setErrorMessage(
          error?.message ||
            'Unable to load order details right now. Please try again.',
        )
        setStatus('error')
      })

    return () => controller.abort()
  }, [orderId, reloadCount])

  if (status === 'loading') {
    return <OrderDetailSkeleton />
  }

  if (status === 'not_found') {
    return (
      <div className={styles.page}>
        <nav className={styles.breadcrumbNav} aria-label="Breadcrumb">
          <ol className={styles.breadcrumbList}>
            <li>
              <Link to="/" className={styles.breadcrumbLink}>
                Home
              </Link>
            </li>
            <li aria-hidden="true" className={styles.breadcrumbSep}>
              /
            </li>
            <li>
              <Link to="/orders" className={styles.breadcrumbLink}>
                My Orders
              </Link>
            </li>
            <li aria-hidden="true" className={styles.breadcrumbSep}>
              /
            </li>
            <li className={styles.breadcrumbCurrent} aria-current="page">
              Not Found
            </li>
          </ol>
        </nav>

        <EmptyState
          title="Order not found."
          description="We could not find an order matching this link for your account."
          action={
            <Button as={Link} to="/orders" variant="primary" size="md">
              Back to My Orders
            </Button>
          }
        />
      </div>
    )
  }

  if (status === 'error' || !order) {
    return (
      <div className={styles.page}>
        {isSessionExpired ? (
          <ErrorState
            title="Sign in required to inspect this order."
            message={errorMessage}
            action={
              <Button
                as={Link}
                to="/login"
                state={{
                  from: `${location.pathname}${location.search}`,
                  reason: 'expired',
                }}
                variant="primary"
                size="sm"
              >
                Sign In
              </Button>
            }
          />
        ) : (
          <ErrorState
            title="Unable to load order details."
            message={errorMessage}
            onRetry={handleRetry}
            action={
              <Button as={Link} to="/orders" variant="outline" size="sm">
                Back to My Orders
              </Button>
            }
          />
        )}
      </div>
    )
  }

  const badgeMeta = resolveOrderStatusBadge(order.status)
  const formattedTime = formatOrderTimestamp(order.created_at)
  const totalQuantity = order.items.reduce(
    (sum, item) => sum + (item.quantity || 0),
    0,
  )

  return (
    <div className={styles.page}>
      <nav className={styles.breadcrumbNav} aria-label="Breadcrumb">
        <ol className={styles.breadcrumbList}>
          <li>
            <Link to="/" className={styles.breadcrumbLink}>
              Home
            </Link>
          </li>
          <li aria-hidden="true" className={styles.breadcrumbSep}>
            /
          </li>
          <li>
            <Link to="/orders" className={styles.breadcrumbLink}>
              My Orders
            </Link>
          </li>
          <li aria-hidden="true" className={styles.breadcrumbSep}>
            /
          </li>
          <li className={styles.breadcrumbCurrent} aria-current="page">
            Order #{order.order_id}
          </li>
        </ol>
      </nav>

      <div className={styles.layoutGrid}>
        {/* Order Summary Header Card */}
        <section
          className={styles.summaryCard}
          aria-labelledby="order-detail-heading"
        >
          <div className={styles.summaryHeader}>
            <div>
              <p className={styles.eyebrow}>Order Receipt</p>
              <h1 id="order-detail-heading" className={styles.title}>
                Order #{order.order_id}
              </h1>
              {formattedTime ? (
                <p className={styles.timestamp}>Placed on {formattedTime}</p>
              ) : null}
            </div>

            <StatusBadge
              kind="neutral"
              status={badgeMeta.toneStatus}
              label={badgeMeta.label}
            />
          </div>

          <dl className={styles.summaryList}>
            <div className={styles.summaryRow}>
              <dt>Order Status</dt>
              <dd className={styles.statusText}>{badgeMeta.label}</dd>
            </div>
            <div className={styles.summaryRow}>
              <dt>Total Units</dt>
              <dd>{totalQuantity}</dd>
            </div>
            <div className={styles.summaryRow}>
              <dt>Server-Confirmed Total</dt>
              <dd className={styles.totalAmount}>
                {formatPriceInr(order.total_inr)}
              </dd>
            </div>
          </dl>

          <p className={styles.serverNote}>
            Order totals and line-item unit prices reflect the exact values
            calculated and saved by the server when the order was placed.
          </p>

          <div className={styles.navActions}>
            <Link to="/orders" className={styles.backLink}>
              ← Back to My Orders
            </Link>
            <Button as={Link} to="/crafts" variant="outline" size="sm">
              Continue Exploring Crafts
            </Button>
          </div>
        </section>

        {/* Line Items Breakdown */}
        <section
          className={styles.itemsCard}
          aria-labelledby="order-items-heading"
        >
          <div className={styles.itemsHeader}>
            <h2 id="order-items-heading" className={styles.sectionTitle}>
              Items in This Order
            </h2>
            <p className={styles.itemsSub}>
              {order.items.length}{' '}
              {order.items.length === 1 ? 'line item' : 'line items'}
            </p>
          </div>

          <ul className={styles.itemsList}>
            {order.items.map((item) => {
              const offer = offerDetails[item.offer_id] || null
              const artisanProfile =
                artisanProfiles[item.artisan_public_id] || null
              const displayTitle =
                offer?.design_title ||
                offer?.title ||
                offer?.craft_name ||
                `Offer #${item.offer_id}`
              const artisanName =
                offer?.artisan_name || artisanProfile?.name || null
              const artisanDistrict = artisanProfile?.district || null
              const lineTotal =
                typeof item.unit_price_inr === 'number'
                  ? item.unit_price_inr * item.quantity
                  : null

              return (
                <li
                  key={item.item_id ?? `${order.order_id}-${item.offer_id}`}
                  className={styles.lineItemCard}
                >
                  <div className={styles.lineItemTop}>
                    <div>
                      <p className={styles.lineItemIds}>
                        <span>Offer #{item.offer_id}</span>
                        {item.item_id ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Item #{item.item_id}</span>
                          </>
                        ) : null}
                      </p>
                      <h3 className={styles.lineItemTitle}>{displayTitle}</h3>
                      {artisanName ? (
                        <p className={styles.lineItemArtisan}>
                          Artisan: {artisanName}
                          {artisanDistrict ? ` (${artisanDistrict})` : ''}
                        </p>
                      ) : item.artisan_public_id ? (
                        <p className={styles.lineItemArtisan}>
                          Artisan Reference: {item.artisan_public_id}
                        </p>
                      ) : null}
                      {offer?.material ? (
                        <p className={styles.lineItemMaterial}>
                          Material: {offer.material}
                        </p>
                      ) : null}
                    </div>

                    <div className={styles.linePriceColumn}>
                      <p className={styles.lineTotal}>
                        {formatPriceInr(lineTotal)}
                      </p>
                      <p className={styles.unitBreakdown}>
                        Qty {item.quantity} ×{' '}
                        {formatPriceInr(item.unit_price_inr)}
                      </p>
                    </div>
                  </div>

                  <div className={styles.lineItemFooter}>
                    {offer?.design_id ? (
                      <Link
                        to={`/crafts/${offer.design_id}`}
                        className={styles.secondaryActionLink}
                      >
                        View Craft Design →
                      </Link>
                    ) : (
                      <span />
                    )}

                    <Button
                      as={Link}
                      to={`/offers/${item.offer_id}`}
                      variant="outline"
                      size="sm"
                    >
                      View Offer →
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </div>
  )
}

export function OrderDetailPage() {
  const { orderId } = useParams()
  return <OrderDetailContent key={orderId || 'missing'} orderId={orderId} />
}

export default OrderDetailPage
