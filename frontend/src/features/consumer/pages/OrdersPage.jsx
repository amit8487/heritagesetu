import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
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
import { fetchMyOrders } from '../services/consumerOrderService.js'
import styles from './OrdersPage.module.css'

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

function OrdersListSkeleton() {
  return (
    <div
      className={styles.orderList}
      role="status"
      aria-label="Loading your orders"
    >
      {[1, 2, 3].map((item) => (
        <div key={item} className={styles.skeletonCard}>
          <div className={styles.skeletonTop}>
            <div className={styles.skeletonShort} />
            <div className={styles.skeletonPill} />
          </div>
          <div className={styles.skeletonTitle} />
          <div className={styles.skeletonLine} />
          <div className={styles.skeletonButton} />
        </div>
      ))}
      <span className="sr-only">Loading your orders…</span>
    </div>
  )
}

export function OrdersPage() {
  const [orders, setOrders] = useState([])
  const [status, setStatus] = useState('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSessionExpired, setIsSessionExpired] = useState(false)
  const [reloadCount, setReloadCount] = useState(0)
  const [offerSummaries, setOfferSummaries] = useState({})
  const [artisanNames, setArtisanNames] = useState({})

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'My Orders — HeritageSetu'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const handleRetry = useCallback(() => {
    setStatus('loading')
    setErrorMessage('')
    setIsSessionExpired(false)
    setReloadCount((count) => count + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    fetchMyOrders({ signal: controller.signal })
      .then((loadedOrders) => {
        setOrders(loadedOrders)
        setStatus('ready')
        setErrorMessage('')
        setIsSessionExpired(false)

        // Best-effort enrichment for human-readable offer titles & artisan names; never blocks or breaks orders page
        const offerIds = new Set()
        const artisanIds = new Set()
        for (const order of loadedOrders) {
          for (const item of order.items) {
            if (item.offer_id) offerIds.add(item.offer_id)
            if (item.artisan_public_id) artisanIds.add(item.artisan_public_id)
          }
        }

        if (offerIds.size > 0) {
          Promise.allSettled(
            [...offerIds].map((id) =>
              fetchOfferById(id, { signal: controller.signal }).then((offer) => ({
                id,
                offer,
              })),
            ),
          ).then((results) => {
            if (controller.signal.aborted) return
            const nextMap = {}
            for (const entry of results) {
              if (entry.status === 'fulfilled' && entry.value?.offer) {
                nextMap[entry.value.id] = entry.value.offer
              }
            }
            if (Object.keys(nextMap).length > 0) {
              setOfferSummaries(nextMap)
            }
          })
        }

        if (artisanIds.size > 0) {
          Promise.allSettled(
            [...artisanIds].map((pubId) =>
              fetchArtisanByPublicId(pubId, { signal: controller.signal }).then(
                (profile) => ({ pubId, profile }),
              ),
            ),
          ).then((results) => {
            if (controller.signal.aborted) return
            const nextMap = {}
            for (const entry of results) {
              if (entry.status === 'fulfilled' && entry.value?.profile?.name) {
                nextMap[entry.value.pubId] = entry.value.profile.name
              }
            }
            if (Object.keys(nextMap).length > 0) {
              setArtisanNames(nextMap)
            }
          })
        }
      })
      .catch((error) => {
        if (error?.isAborted) return
        if (error?.status === 401 || error?.code === 'UNAUTHORIZED') {
          setIsSessionExpired(true)
          setErrorMessage(
            'Your session has expired. Please sign in again to view your orders.',
          )
          setStatus('error')
          return
        }
        setIsSessionExpired(false)
        setErrorMessage(
          error?.message || 'Unable to load your orders. Please try again.',
        )
        setStatus('error')
      })

    return () => controller.abort()
  }, [reloadCount])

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
          <li className={styles.breadcrumbCurrent} aria-current="page">
            My Orders
          </li>
        </ol>
      </nav>

      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>My Orders</h1>
          <p className={styles.subtitle}>
            Review your placed orders and server-confirmed totals.
          </p>
        </div>

        <Link to="/crafts" className={styles.exploreLink}>
          Explore Crafts →
        </Link>
      </header>

      <section aria-label="Order history">
        {status === 'loading' ? (
          <OrdersListSkeleton />
        ) : status === 'error' ? (
          isSessionExpired ? (
            <ErrorState
              title="Sign in required to view your orders."
              message={errorMessage}
              action={
                <Button
                  as={Link}
                  to="/login"
                  state={{ from: '/orders', reason: 'expired' }}
                  variant="primary"
                  size="sm"
                >
                  Sign In
                </Button>
              }
            />
          ) : (
            <ErrorState
              title="Unable to load your orders. Please try again."
              message={errorMessage}
              onRetry={handleRetry}
            />
          )
        ) : orders.length === 0 ? (
          <EmptyState
            title="You have not placed any orders yet."
            description="Browse traditional crafts from Uttar Pradesh and compare offers directly from regional artisans."
            action={
              <Button as={Link} to="/crafts" variant="primary" size="md">
                Explore Crafts
              </Button>
            }
          />
        ) : (
          <div className={styles.orderList}>
            {orders.map((order) => {
              const badgeMeta = resolveOrderStatusBadge(order.status)
              const totalUnits = order.items.reduce(
                (sum, item) => sum + (item.quantity || 0),
                0,
              )
              const formattedTime = formatOrderTimestamp(order.created_at)

              return (
                <article key={order.order_id} className={styles.orderCard}>
                  <div className={styles.cardTopRow}>
                    <div className={styles.orderIdentity}>
                      <h2 className={styles.orderTitle}>
                        Order #{order.order_id}
                      </h2>
                      {formattedTime ? (
                        <p className={styles.orderTimestamp}>{formattedTime}</p>
                      ) : null}
                    </div>

                    <div className={styles.topRightGroup}>
                      <StatusBadge
                        kind="neutral"
                        status={badgeMeta.toneStatus}
                        label={badgeMeta.label}
                      />
                      <p className={styles.orderTotal}>
                        {formatPriceInr(order.total_inr)}
                      </p>
                    </div>
                  </div>

                  {order.items.length > 0 ? (
                    <ul className={styles.itemPreviewList}>
                      {order.items.map((item) => {
                        const enrichedOffer = offerSummaries[item.offer_id]
                        const artisanName =
                          enrichedOffer?.artisan_name ||
                          artisanNames[item.artisan_public_id] ||
                          null
                        const itemTitle =
                          enrichedOffer?.design_title ||
                          enrichedOffer?.title ||
                          enrichedOffer?.craft_name ||
                          `Offer #${item.offer_id}`

                        return (
                          <li
                            key={item.item_id ?? `${order.order_id}-${item.offer_id}`}
                            className={styles.itemPreviewRow}
                          >
                            <span className={styles.itemPreviewName}>
                              <strong>{itemTitle}</strong>
                              {artisanName ? (
                                <span className={styles.itemArtisanName}>
                                  {' '}
                                  · {artisanName}
                                </span>
                              ) : null}
                            </span>
                            <span className={styles.itemQtyPrice}>
                              Qty {item.quantity} ×{' '}
                              {formatPriceInr(item.unit_price_inr)}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  ) : null}

                  <div className={styles.cardFooter}>
                    <p className={styles.itemCountNote}>
                      {totalUnits}{' '}
                      {totalUnits === 1 ? 'item' : 'items'} · Server-confirmed
                      total
                    </p>

                    <Button
                      as={Link}
                      to={`/orders/${order.order_id}`}
                      variant="outline"
                      size="sm"
                    >
                      View Order Details →
                    </Button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

export default OrdersPage
