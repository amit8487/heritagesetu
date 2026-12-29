import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  Button,
  EmptyState,
  ErrorState,
  ProductEvidenceBadge,
  SellerStatusBadge,
} from '../../../components/ui'
import { useAuth } from '../../../hooks/useAuth.js'
import {
  fetchArtisanByPublicId,
  fetchCraftDesignById,
  fetchDesignOffers,
  fetchOfferById,
} from '../services/consumerCatalogService.js'
import { createOrder } from '../services/consumerOrderService.js'
import { toCraftSlug } from '../utils/craftSlug.js'
import { getEditorialCraftContextMedia } from '../utils/editorialMedia.js'
import styles from './OfferDetailPage.module.css'

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

function formatPriceInr(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return 'Price unavailable'
  }
  return INR_FORMATTER.format(amount)
}

function formatReadableTimestamp(value) {
  if (!value) return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed)
}

function OfferDetailSkeleton() {
  return (
    <div
      className={styles.page}
      role="status"
      aria-label="Loading offer details"
    >
      <div className={styles.skeletonBreadcrumb} />
      <div className={styles.skeletonLayout}>
        <div className={styles.skeletonLeftCol}>
          <div className={styles.skeletonMedia} />
          <div className={styles.skeletonLineLg} />
          <div className={styles.skeletonLineMd} />
          <div className={styles.skeletonCard} />
        </div>
        <div className={styles.skeletonRightCol}>
          <div className={styles.skeletonPanel} />
        </div>
      </div>
      <span className="sr-only">Loading artisan offer details…</span>
    </div>
  )
}

function OfferDetailContent({ offerId }) {
  const location = useLocation()
  const quantityInputId = useId()
  const { isAuthenticated, role } = useAuth()

  const [offer, setOffer] = useState(null)
  const [offerStatus, setOfferStatus] = useState('loading')
  const [offerError, setOfferError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  const [artisanProfile, setArtisanProfile] = useState(null)
  const [designDetail, setDesignDetail] = useState(null)
  const [competingArtisanCount, setCompetingArtisanCount] = useState(null)

  const [imageFailed, setImageFailed] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [quantityInputError, setQuantityInputError] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [orderError, setOrderError] = useState('')
  const [orderErrorStatus, setOrderErrorStatus] = useState(null)
  const [orderConfirmation, setOrderConfirmation] = useState(null)
  const [showStickyPurchaseBar, setShowStickyPurchaseBar] = useState(false)

  const orderAbortRef = useRef(null)
  const orderPanelRef = useRef(null)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [offerId])

  useEffect(() => {
    return () => {
      orderAbortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (offerStatus !== 'ready' || orderConfirmation) {
      return undefined
    }

    let frameId = null
    const updateStickyVisibility = () => {
      frameId = null
      const panelEl = orderPanelRef.current
      if (!panelEl) return
      const rect = panelEl.getBoundingClientRect()
      setShowStickyPurchaseBar(rect.bottom < 84)
    }

    const scheduleCheck = () => {
      if (frameId !== null) return
      frameId = window.requestAnimationFrame(updateStickyVisibility)
    }

    window.addEventListener('scroll', scheduleCheck, { passive: true })
    window.addEventListener('resize', scheduleCheck, { passive: true })

    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId)
      window.removeEventListener('scroll', scheduleCheck)
      window.removeEventListener('resize', scheduleCheck)
    }
  }, [offerStatus, orderConfirmation])

  const loadOfferAndContext = useCallback(
    (signal) =>
      fetchOfferById(offerId, { signal }).then((loadedOffer) => {
        setOffer(loadedOffer)
        setOfferStatus('ready')
        setOfferError('')

        const contextRequests = []
        if (loadedOffer.artisan_public_id) {
          contextRequests.push(
            fetchArtisanByPublicId(loadedOffer.artisan_public_id, { signal })
              .then((profile) => setArtisanProfile(profile))
              .catch(() => {}),
          )
        }
        if (loadedOffer.design_id) {
          contextRequests.push(
            fetchCraftDesignById(loadedOffer.design_id, { signal })
              .then((design) => setDesignDetail(design))
              .catch(() => {}),
          )
          contextRequests.push(
            fetchDesignOffers(loadedOffer.design_id, { signal })
              .then((res) => {
                if (Array.isArray(res?.offers)) {
                  setCompetingArtisanCount(res.offers.length)
                }
              })
              .catch(() => {}),
          )
        }

        return Promise.allSettled(contextRequests)
      }),
    [offerId],
  )

  useEffect(() => {
    const controller = new AbortController()

    loadOfferAndContext(controller.signal).catch((error) => {
      if (error?.isAborted) return
      if (error?.status === 404 || error?.code === 'NOT_FOUND') {
        setOffer(null)
        setOfferStatus('not_found')
        return
      }
      setOfferError(
        error?.message ||
          'Unable to load offer details. Please try again.',
      )
      setOfferStatus('error')
    })

    return () => controller.abort()
  }, [loadOfferAndContext, reloadCount])

  useEffect(() => {
    const headingName =
      offer?.design_title || offer?.craft_name || offer?.title
    if (!headingName) return undefined
    const previousTitle = document.title
    document.title = `${headingName} (${offer.artisan_name}) — HeritageSetu`
    return () => {
      document.title = previousTitle
    }
  }, [offer?.design_title, offer?.craft_name, offer?.title, offer?.artisan_name])

  const handleRetry = useCallback(() => {
    setOfferStatus('loading')
    setOfferError('')
    setReloadCount((count) => count + 1)
  }, [])

  if (offerStatus === 'loading') {
    return <OfferDetailSkeleton />
  }

  if (offerStatus === 'not_found') {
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
              <Link to="/crafts" className={styles.breadcrumbLink}>
                Explore Crafts
              </Link>
            </li>
            <li aria-hidden="true" className={styles.breadcrumbSep}>
              /
            </li>
            <li className={styles.breadcrumbCurrent} aria-current="page">
              Offer Not Found
            </li>
          </ol>
        </nav>

        <EmptyState
          title="Offer not found."
          description="This artisan offer could not be found or is no longer publicly available."
          action={
            <Button as={Link} to="/crafts" variant="primary" size="md">
              Back to Explore Crafts
            </Button>
          }
        />
      </div>
    )
  }

  if (offerStatus === 'error' || !offer) {
    return (
      <div className={styles.page}>
        <ErrorState
          title="Unable to load offer details. Please try again."
          message={offerError}
          onRetry={handleRetry}
          action={
            <Button as={Link} to="/crafts" variant="outline" size="sm">
              Back to Explore Crafts
            </Button>
          }
        />
      </div>
    )
  }

  const craftCategory =
    designDetail?.craft_category ||
    offer.craft_category ||
    offer.craft_name ||
    'Craft'
  const designTitle =
    designDetail?.design_title ||
    offer.design_title ||
    offer.title ||
    offer.craft_name
  const craftSlug = toCraftSlug(craftCategory)
  const categoryUrl = `/crafts/category/${encodeURIComponent(craftSlug)}`
  const designUrl = offer.design_id ? `/crafts/${offer.design_id}` : '/crafts'
  const district = artisanProfile?.district || designDetail?.district || offer.district

  const editorialMedia = getEditorialCraftContextMedia({
    design_id: offer.design_id,
    craft_category: craftCategory,
    design_title: designTitle,
    craft_name: offer.craft_name,
    district,
  })
  const hasBackendImage = Boolean(offer.image_url) && !imageFailed
  const imageSrc = hasBackendImage ? offer.image_url : editorialMedia.src
  const imageAlt = hasBackendImage
    ? `${designTitle} by ${offer.artisan_name}`
    : editorialMedia.alt

  const stockCount =
    typeof offer.stock === 'number' && Number.isFinite(offer.stock)
      ? offer.stock
      : 0
  const isOutOfStock = stockCount <= 0
  const clampedQuantity =
    stockCount > 0 ? Math.min(Math.max(1, quantity), stockCount) : 1
  const estimatedSubtotal =
    typeof offer.price_inr === 'number'
      ? offer.price_inr * clampedQuantity
      : null

  const returnLocation = `${location.pathname}${location.search}`

  const handleDecrement = () => {
    if (isOutOfStock || isSubmitting) return
    setQuantityInputError('')
    setOrderError('')
    setQuantity((prev) => Math.max(1, prev - 1))
  }

  const handleIncrement = () => {
    if (isOutOfStock || isSubmitting) return
    setQuantityInputError('')
    setOrderError('')
    setQuantity((prev) => Math.min(stockCount, prev + 1))
  }

  const handleQuantityChange = (event) => {
    const raw = event.target.value
    setOrderError('')
    if (raw === '') {
      setQuantity(1)
      setQuantityInputError('Enter a quantity between 1 and available stock.')
      return
    }
    const parsed = Number(raw)
    if (!Number.isInteger(parsed) || parsed < 1) {
      setQuantityInputError('Quantity must be at least 1.')
      return
    }
    if (stockCount > 0 && parsed > stockCount) {
      setQuantity(stockCount)
      setQuantityInputError(`Only ${stockCount} available in stock.`)
      return
    }
    setQuantityInputError('')
    setQuantity(parsed)
  }

  const handlePlaceOrder = async (event) => {
    event.preventDefault()
    if (isSubmitting || isOutOfStock) return

    if (!Number.isInteger(clampedQuantity) || clampedQuantity < 1) {
      setQuantityInputError('Quantity must be at least 1.')
      return
    }
    if (clampedQuantity > stockCount) {
      setQuantityInputError(`Only ${stockCount} available in stock.`)
      return
    }

    setQuantityInputError('')
    setOrderError('')
    setOrderErrorStatus(null)
    setIsSubmitting(true)

    orderAbortRef.current?.abort()
    const controller = new AbortController()
    orderAbortRef.current = controller

    try {
      const confirmation = await createOrder({
        offerId: offer.offer_id,
        quantity: clampedQuantity,
        signal: controller.signal,
      })

      setOrderConfirmation(confirmation)

      // Refresh live offer record so displayed remaining stock reflects database state
      fetchOfferById(offer.offer_id, { signal: controller.signal })
        .then((refreshed) => {
          setOffer(refreshed)
          if (typeof refreshed.stock === 'number' && refreshed.stock > 0) {
            setQuantity((prev) => Math.min(prev, refreshed.stock))
          }
        })
        .catch(() => {})
    } catch (error) {
      if (error?.isAborted) return

      setOrderErrorStatus(error?.status ?? null)
      if (error?.status === 401) {
        setOrderError('Your session expired. Please sign in again to place your order.')
      } else if (error?.status === 403) {
        setOrderError('Orders can only be placed using a customer account.')
      } else if (error?.status === 409) {
        setOrderError(
          error?.message ||
            'Insufficient stock remains for the requested quantity.',
        )
        fetchOfferById(offer.offer_id)
          .then((refreshed) => setOffer(refreshed))
          .catch(() => {})
      } else {
        setOrderError(
          error?.message ||
            'Unable to place your order right now. Please try again.',
        )
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleScrollToOrderPanel = () => {
    const panelEl = orderPanelRef.current
    if (!panelEl) return
    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    panelEl.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'center',
    })
    const primaryTarget = panelEl.querySelector(
      'button[type="submit"], a[href], input[type="number"]',
    )
    if (primaryTarget instanceof HTMLElement) {
      primaryTarget.focus({ preventScroll: true })
    }
  }

  const confirmedLineItem = orderConfirmation?.items?.[0] || null
  const confirmedQty = confirmedLineItem?.quantity ?? clampedQuantity
  const formattedCreatedAt = formatReadableTimestamp(
    orderConfirmation?.created_at,
  )
  const shouldShowStickyBar = Boolean(
    showStickyPurchaseBar && !orderConfirmation && offerStatus === 'ready',
  )

  return (
    <div className={styles.page}>
      {/* Breadcrumb Navigation */}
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
            <Link to="/crafts" className={styles.breadcrumbLink}>
              Explore Crafts
            </Link>
          </li>
          <li aria-hidden="true" className={styles.breadcrumbSep}>
            /
          </li>
          <li>
            <Link to={categoryUrl} className={styles.breadcrumbLink}>
              {craftCategory}
            </Link>
          </li>
          <li aria-hidden="true" className={styles.breadcrumbSep}>
            /
          </li>
          <li>
            <Link to={designUrl} className={styles.breadcrumbLink}>
              {designTitle}
            </Link>
          </li>
          <li aria-hidden="true" className={styles.breadcrumbSep}>
            /
          </li>
          <li className={styles.breadcrumbCurrent} aria-current="page">
            {offer.artisan_name}&apos;s Offer
          </li>
        </ol>
      </nav>

      {/* Main 2-Column Editorial Layout on Desktop / Purchase-Priority Flow on Mobile */}
      <div className={styles.layoutGrid}>
        {/* 1. Framed Product Visual */}
        <figure className={styles.visualArea}>
          <div className={styles.visualFrame}>
            <img
              src={imageSrc}
              alt={imageAlt}
              className={styles.visualImage}
              decoding="async"
              style={
                !hasBackendImage && editorialMedia.objectPosition
                  ? { objectPosition: editorialMedia.objectPosition }
                  : undefined
              }
              onError={() => {
                if (!imageFailed) setImageFailed(true)
              }}
            />
            {!hasBackendImage ? (
              <span className={styles.visualBadge}>
                Representative craft imagery
              </span>
            ) : null}
          </div>
          <figcaption className={styles.visualCaption}>
            {hasBackendImage
              ? `Product imagery supplied for ${offer.artisan_name}'s offer.`
              : 'Representative craft imagery illustrating regional craft heritage; actual artisan finish may vary.'}
          </figcaption>
        </figure>

        {/* 2. Craft Title & Seller Summary (Seamless top of Overview on Desktop; right above Purchase Card on Mobile) */}
        <section
          className={styles.heroSummaryArea}
          aria-labelledby="offer-heading"
        >
          <div className={styles.eyebrowRow}>
            {district ? (
              <span className={styles.districtEyebrow}>{district}</span>
            ) : null}
            <Link to={categoryUrl} className={styles.categoryPill}>
              {craftCategory}
            </Link>
          </div>

          <h1 id="offer-heading" className={styles.title}>
            {designTitle}
          </h1>

          {offer.title &&
          offer.title.toLowerCase() !== designTitle.toLowerCase() ? (
            <p className={styles.offerSubtitle}>Offer Listing: {offer.title}</p>
          ) : null}

          <p className={styles.mobileSellerLine}>
            Offered by <strong>{offer.artisan_name}</strong>
            {district ? ` · ${district}` : ''}
          </p>
        </section>

        {/* 3. Order Placement Panel (Sticky Col 2 on Desktop; immediately after Image & Title on Mobile) */}
        <aside className={styles.rightColumn} aria-label="Order placement">
          <div
            ref={orderPanelRef}
            id="offer-order-panel"
            className={styles.orderPanel}
          >
            {orderConfirmation ? (
              <div
                className={styles.confirmationBox}
                role="status"
                aria-live="polite"
              >
                <p className={styles.confirmEyebrow}>Order Confirmed</p>
                <h2 className={styles.confirmTitle}>
                  Order #{orderConfirmation.order_id} Placed
                </h2>
                <p className={styles.confirmCopy}>
                  Your order has been recorded directly for{' '}
                  <strong>{offer.artisan_name}</strong> with server-verified
                  pricing and stock reservation.
                </p>

                <dl className={styles.receiptList}>
                  <div className={styles.receiptRow}>
                    <dt>Craft Design</dt>
                    <dd>{designTitle}</dd>
                  </div>
                  <div className={styles.receiptRow}>
                    <dt>Quantity Ordered</dt>
                    <dd>{confirmedQty}</dd>
                  </div>
                  <div className={styles.receiptRow}>
                    <dt>Server-Confirmed Total</dt>
                    <dd className={styles.receiptTotal}>
                      {formatPriceInr(orderConfirmation.total_inr)}
                    </dd>
                  </div>
                  <div className={styles.receiptRow}>
                    <dt>Order Status</dt>
                    <dd className={styles.receiptStatus}>
                      {orderConfirmation.status}
                    </dd>
                  </div>
                  {formattedCreatedAt ? (
                    <div className={styles.receiptRow}>
                      <dt>Placed At</dt>
                      <dd>{formattedCreatedAt}</dd>
                    </div>
                  ) : null}
                </dl>

                <div className={styles.confirmActions}>
                  <Button
                    as={Link}
                    to="/orders"
                    variant="primary"
                    size="md"
                    fullWidth
                  >
                    View My Orders
                  </Button>
                  <Button
                    as={Link}
                    to="/crafts"
                    variant="outline"
                    size="md"
                    fullWidth
                  >
                    Continue Exploring Crafts
                  </Button>
                </div>
              </div>
            ) : (
              <form
                className={styles.orderForm}
                onSubmit={handlePlaceOrder}
                noValidate
              >
                <div className={styles.priceHeader}>
                  <div>
                    <p className={styles.priceEyebrow}>Artisan Offer Price</p>
                    <p className={styles.unitPrice}>
                      {formatPriceInr(offer.price_inr)}
                    </p>
                  </div>
                  <p
                    className={[
                      styles.stockBadge,
                      isOutOfStock ? styles.stockOut : styles.stockAvailable,
                    ].join(' ')}
                    aria-live="polite"
                  >
                    {isOutOfStock
                      ? 'Out of Stock'
                      : `In Stock — ${stockCount} available`}
                  </p>
                </div>

                <p className={styles.sellerSummary}>
                  Offered by <strong>{offer.artisan_name}</strong>
                  {district ? ` · ${district}` : ''}
                </p>

                <div className={styles.quantitySection}>
                  <label htmlFor={quantityInputId} className={styles.quantityLabel}>
                    Quantity
                  </label>
                  <div className={styles.stepperGroup}>
                    <button
                      type="button"
                      className={styles.stepperBtn}
                      onClick={handleDecrement}
                      disabled={isOutOfStock || isSubmitting || clampedQuantity <= 1}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <input
                      id={quantityInputId}
                      type="number"
                      min={1}
                      max={Math.max(1, stockCount)}
                      step={1}
                      inputMode="numeric"
                      value={clampedQuantity}
                      onChange={handleQuantityChange}
                      disabled={isOutOfStock || isSubmitting}
                      className={styles.quantityInput}
                    />
                    <button
                      type="button"
                      className={styles.stepperBtn}
                      onClick={handleIncrement}
                      disabled={
                        isOutOfStock ||
                        isSubmitting ||
                        clampedQuantity >= stockCount
                      }
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                  {quantityInputError ? (
                    <p className={styles.inlineError} role="alert">
                      {quantityInputError}
                    </p>
                  ) : null}
                </div>

                <div className={styles.subtotalBox}>
                  <div className={styles.subtotalRow}>
                    <span className={styles.subtotalLabel}>
                      Estimated Total
                    </span>
                    <span className={styles.subtotalValue}>
                      {formatPriceInr(estimatedSubtotal)}
                    </span>
                  </div>
                  <p className={styles.subtotalDisclaimer}>
                    Client estimate shown for convenience; final order total and
                    stock reservation are confirmed by the server upon submission.
                  </p>
                </div>

                {orderError ? (
                  <div className={styles.orderErrorAlert} role="alert">
                    <p className={styles.orderErrorText}>{orderError}</p>
                    {orderErrorStatus === 401 ? (
                      <Link
                        to="/login"
                        state={{ from: returnLocation }}
                        className={styles.signInAgainLink}
                      >
                        Sign In Again →
                      </Link>
                    ) : null}
                  </div>
                ) : null}

                {!isAuthenticated ? (
                  <div className={styles.authGateBox}>
                    <p className={styles.authGateCopy}>
                      Sign in to place your order directly with this artisan.
                    </p>
                    <Button
                      as={Link}
                      to="/login"
                      state={{ from: returnLocation }}
                      variant="primary"
                      size="md"
                      fullWidth
                    >
                      Sign In to Place Order
                    </Button>
                  </div>
                ) : role !== 'consumer' ? (
                  <div className={styles.authGateBox}>
                    <p className={styles.authGateCopy}>
                      Orders can only be placed using a customer account.
                    </p>
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      fullWidth
                      disabled
                    >
                      Place Order
                    </Button>
                  </div>
                ) : isOutOfStock ? (
                  <div className={styles.authGateBox}>
                    <p className={styles.authGateCopy}>
                      This listing currently has zero units remaining in stock.
                    </p>
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      fullWidth
                      disabled
                    >
                      Out of Stock
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    fullWidth
                    loading={isSubmitting}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Placing Order...' : 'Place Order'}
                  </Button>
                )}
              </form>
            )}
          </div>
        </aside>

        {/* 4. Craft Description & Specifications */}
        <section
          className={styles.detailsArea}
          aria-label="Craft description and specifications"
        >
          {designDetail?.description ? (
            <p className={styles.description}>{designDetail.description}</p>
          ) : null}

          <dl className={styles.attributeGrid}>
            <div className={styles.attributeRow}>
              <dt>Offer Reference</dt>
              <dd>#{offer.offer_id}</dd>
            </div>
            {offer.material ? (
              <div className={styles.attributeRow}>
                <dt>Material &amp; Craft Spec</dt>
                <dd>{offer.material}</dd>
              </div>
            ) : null}
            {offer.manufacturing_date ? (
              <div className={styles.attributeRow}>
                <dt>Crafted Date</dt>
                <dd>{formatReadableTimestamp(offer.manufacturing_date)}</dd>
              </div>
            ) : null}
            {offer.created_at ? (
              <div className={styles.attributeRow}>
                <dt>Listed On</dt>
                <dd>{formatReadableTimestamp(offer.created_at)}</dd>
              </div>
            ) : null}
            {offer.updated_at ? (
              <div className={styles.attributeRow}>
                <dt>Last Updated</dt>
                <dd>{formatReadableTimestamp(offer.updated_at)}</dd>
              </div>
            ) : null}
          </dl>
        </section>

        {/* 5. Artisan & Workshop Card */}
        <section
          className={`${styles.sectionCard} ${styles.artisanArea}`}
          aria-labelledby="artisan-profile-heading"
        >
          <div className={styles.cardHeaderRow}>
            <div>
              <p className={styles.cardEyebrow}>Artisan &amp; Workshop</p>
              <h2 id="artisan-profile-heading" className={styles.cardTitle}>
                {artisanProfile?.name || offer.artisan_name}
              </h2>
            </div>
            {district ? (
              <span className={styles.districtTag}>{district}</span>
            ) : null}
          </div>

          {artisanProfile?.craft ? (
            <p className={styles.cardMetaLine}>
              Primary craft specialization: {artisanProfile.craft}
            </p>
          ) : null}

          {artisanProfile?.personal_story ? (
            <p className={styles.cardCopy}>{artisanProfile.personal_story}</p>
          ) : null}

          {artisanProfile?.credential_summary ? (
            <p className={styles.cardSubNote}>
              Submitted profile summary: {artisanProfile.credential_summary}
            </p>
          ) : null}

          <div className={styles.cardFooterAction}>
            <Link to={designUrl} className={styles.compareLink}>
              {typeof competingArtisanCount === 'number' &&
              competingArtisanCount > 0
                ? `Compare all ${competingArtisanCount} ${competingArtisanCount === 1 ? 'artisan' : 'artisans'} offering this design →`
                : 'Compare artisans offering this design →'}
            </Link>
          </div>
        </section>

        {/* 6. Verification & Provenance Transparency Card */}
        <section
          className={`${styles.sectionCard} ${styles.provenanceArea}`}
          aria-labelledby="provenance-heading"
        >
          <p className={styles.cardEyebrow}>Verification &amp; Provenance</p>
          <h2 id="provenance-heading" className={styles.cardTitle}>
            Independent Seller &amp; Product Statuses
          </h2>

          <div className={styles.statusList}>
            <div className={styles.statusRow}>
              <span className={styles.statusLabel}>Seller Approval Status</span>
              <SellerStatusBadge status={offer.seller_status} />
            </div>
            <div className={styles.statusRow}>
              <span className={styles.statusLabel}>
                Product Evidence Status
              </span>
              <ProductEvidenceBadge status={offer.product_evidence_status} />
            </div>
          </div>

          {offer.evidence_summary ? (
            <p className={styles.evidenceBox}>
              <strong>Product evidence note:</strong> {offer.evidence_summary}
            </p>
          ) : null}

          <p className={styles.disclaimerNote}>
            Seller approval confirms artisan account onboarding and does not
            automatically verify individual products. Demo-reviewed product
            evidence is not government certification.
          </p>

          {offer.provenance_url ? (
            <div className={styles.cardFooterAction}>
              <Link to={offer.provenance_url} className={styles.provenanceLink}>
                Inspect Product Provenance &amp; QR →
              </Link>
            </div>
          ) : null}
        </section>
      </div>

      {/* Optional Mobile Quick-Return Bar (visible only when scrolled below the main purchase box) */}
      {shouldShowStickyBar ? (
        <div
          className={styles.mobileQuickBar}
          role="region"
          aria-label="Quick order summary"
        >
          <div className={styles.mobileQuickSummary}>
            <span className={styles.mobileQuickPrice}>
              {formatPriceInr(offer.price_inr)}
            </span>
            <span className={styles.mobileQuickStock}>
              {isOutOfStock ? 'Out of stock' : `${stockCount} in stock`}
            </span>
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleScrollToOrderPanel}
          >
            {isOutOfStock
              ? 'View Details ↑'
              : !isAuthenticated
                ? 'Sign In to Order ↑'
                : 'Order Now ↑'}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export function OfferDetailPage() {
  const { offerId } = useParams()
  return <OfferDetailContent key={offerId || 'missing'} offerId={offerId} />
}

export default OfferDetailPage
