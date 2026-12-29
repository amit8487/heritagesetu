import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Button,
  EmptyState,
  ErrorState,
  ProductEvidenceBadge,
  SellerStatusBadge,
} from '../../../components/ui'
import {
  fetchArtisanPublicProfile,
  fetchDesignOffers,
  fetchOfferPublicDetail,
} from '../services/consumerCatalogService.js'
import styles from './DesignOffersSection.module.css'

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

function formatStockLabel(stock) {
  if (typeof stock !== 'number' || !Number.isFinite(stock)) {
    return 'See offer page'
  }
  if (stock <= 0) return 'Out of stock'
  return `${stock} in stock`
}

function validatePriceInputs(rawMin, rawMax) {
  const minStr = String(rawMin ?? '').trim()
  const maxStr = String(rawMax ?? '').trim()

  if (minStr && !/^\d+$/.test(minStr)) {
    return {
      valid: false,
      error: 'Minimum price must be a non-negative whole rupee amount.',
    }
  }
  if (maxStr && !/^\d+$/.test(maxStr)) {
    return {
      valid: false,
      error: 'Maximum price must be a non-negative whole rupee amount.',
    }
  }

  const minVal = minStr ? Number(minStr) : null
  const maxVal = maxStr ? Number(maxStr) : null

  if (minVal !== null && maxVal !== null && minVal > maxVal) {
    return {
      valid: false,
      error: 'Minimum price cannot exceed maximum price.',
    }
  }

  return { valid: true, minStr, maxStr, error: '' }
}

function OffersSkeleton() {
  return (
    <div
      className={styles.offersGrid}
      role="status"
      aria-label="Loading artisan offers"
    >
      {[1, 2].map((item) => (
        <div key={item} className={styles.skeletonCard}>
          <div className={styles.skeletonShort} />
          <div className={styles.skeletonTitle} />
          <div className={styles.skeletonPrice} />
          <div className={styles.skeletonBadges}>
            <div className={styles.skeletonPill} />
            <div className={styles.skeletonPill} />
          </div>
          <div className={styles.skeletonButton} />
        </div>
      ))}
      <span className="sr-only">Loading artisan offers…</span>
    </div>
  )
}

export function DesignOffersSection({ designId }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const minInputId = useId()
  const maxInputId = useId()
  const sortSelectId = useId()

  const appliedMin =
    searchParams.get('min_price_inr') ?? searchParams.get('min_price') ?? ''
  const appliedMax =
    searchParams.get('max_price_inr') ?? searchParams.get('max_price') ?? ''
  const appliedKey = `${appliedMin}|${appliedMax}`

  const [draftEdits, setDraftEdits] = useState({
    baseKey: appliedKey,
    min: appliedMin,
    max: appliedMax,
    validationError: '',
  })
  const [sortBy, setSortBy] = useState('default')
  const [reloadCounter, setReloadCounter] = useState(0)

  const appliedValidation = useMemo(
    () => validatePriceInputs(appliedMin, appliedMax),
    [appliedMin, appliedMax],
  )

  const queryKey = `${designId}|${appliedKey}|${reloadCounter}`
  const [fetchState, setFetchState] = useState({
    status: 'loading',
    key: '',
    offers: [],
    error: '',
  })

  const draftMin =
    draftEdits.baseKey === appliedKey ? draftEdits.min : appliedMin
  const draftMax =
    draftEdits.baseKey === appliedKey ? draftEdits.max : appliedMax
  const inlineValidationError =
    draftEdits.baseKey === appliedKey ? draftEdits.validationError : ''
  const displayedValidationError =
    inlineValidationError ||
    (!appliedValidation.valid ? appliedValidation.error : '')

  const requestSeqRef = useRef(0)
  const offerDetailCacheRef = useRef(new Map())
  const artisanProfileCacheRef = useRef(new Map())
  const searchParamsRef = useRef(searchParams)

  useEffect(() => {
    searchParamsRef.current = searchParams
  }, [searchParams])

  const hasAppliedPriceFilter = Boolean(
    appliedMin.trim() || appliedMax.trim(),
  )
  const hasDraftInput = Boolean(draftMin.trim() || draftMax.trim())

  const updatePriceParams = useCallback(
    (nextMin, nextMax) => {
      const next = new URLSearchParams(searchParamsRef.current)
      next.delete('min_price')
      next.delete('max_price')

      if (nextMin) {
        next.set('min_price_inr', nextMin)
      } else {
        next.delete('min_price_inr')
      }

      if (nextMax) {
        next.set('max_price_inr', nextMax)
      } else {
        next.delete('max_price_inr')
      }

      setSearchParams(next)
    },
    [setSearchParams],
  )

  const handleMinChange = (value) => {
    setDraftEdits({
      baseKey: appliedKey,
      min: value,
      max: draftMax,
      validationError: '',
    })
  }

  const handleMaxChange = (value) => {
    setDraftEdits({
      baseKey: appliedKey,
      min: draftMin,
      max: value,
      validationError: '',
    })
  }

  const handleApplyFilter = (event) => {
    event.preventDefault()
    const check = validatePriceInputs(draftMin, draftMax)
    if (!check.valid) {
      setDraftEdits({
        baseKey: appliedKey,
        min: draftMin,
        max: draftMax,
        validationError: check.error,
      })
      return
    }
    setDraftEdits({
      baseKey: `${check.minStr}|${check.maxStr}`,
      min: check.minStr,
      max: check.maxStr,
      validationError: '',
    })
    updatePriceParams(check.minStr, check.maxStr)
  }

  const handleClearFilters = useCallback(() => {
    setDraftEdits({
      baseKey: '|',
      min: '',
      max: '',
      validationError: '',
    })
    if (hasAppliedPriceFilter) {
      updatePriceParams('', '')
    }
  }, [hasAppliedPriceFilter, updatePriceParams])

  const handleRetryOffers = useCallback(() => {
    setFetchState((prev) => ({
      ...prev,
      status: 'loading',
      key: '',
      error: '',
    }))
    setReloadCounter((count) => count + 1)
  }, [])

  useEffect(() => {
    if (!appliedValidation.valid) {
      return undefined
    }

    const requestId = ++requestSeqRef.current
    const activeKey = `${designId}|${appliedMin}|${appliedMax}|${reloadCounter}`
    const controller = new AbortController()

    const mergeCachedDetails = (baseOffers) =>
      baseOffers.map((offer) => {
        const cachedOffer = offerDetailCacheRef.current.get(offer.offer_id)
        const cachedArtisan = cachedOffer?.artisan_public_id
          ? artisanProfileCacheRef.current.get(cachedOffer.artisan_public_id)
          : null
        return {
          ...offer,
          ...(cachedOffer || {}),
          district:
            cachedArtisan?.district ||
            offer.district ||
            cachedOffer?.district ||
            null,
        }
      })

    fetchDesignOffers(designId, {
      minPrice: appliedValidation.minStr || undefined,
      maxPrice: appliedValidation.maxStr || undefined,
      signal: controller.signal,
    })
      .then(async (result) => {
        if (requestId !== requestSeqRef.current) return

        const initialOffers = mergeCachedDetails(result.offers)
        setFetchState({
          status: 'ready',
          key: activeKey,
          offers: initialOffers,
          error: '',
        })

        // Best-effort enrichment for factual stock/material/district via existing public endpoints
        const missingOfferIds = initialOffers
          .slice(0, 12)
          .filter((o) => !offerDetailCacheRef.current.has(o.offer_id))
          .map((o) => o.offer_id)

        if (missingOfferIds.length === 0) return

        const detailResults = await Promise.allSettled(
          missingOfferIds.map((id) =>
            fetchOfferPublicDetail(id, { signal: controller.signal }),
          ),
        )
        if (controller.signal.aborted || requestId !== requestSeqRef.current) {
          return
        }

        const artisanIdsToFetch = new Set()
        for (const item of detailResults) {
          if (item.status === 'fulfilled' && item.value) {
            offerDetailCacheRef.current.set(item.value.offer_id, item.value)
            if (
              item.value.artisan_public_id &&
              !artisanProfileCacheRef.current.has(item.value.artisan_public_id)
            ) {
              artisanIdsToFetch.add(item.value.artisan_public_id)
            }
          }
        }

        if (artisanIdsToFetch.size > 0) {
          const profileResults = await Promise.allSettled(
            [...artisanIdsToFetch].map((pubId) =>
              fetchArtisanPublicProfile(pubId, { signal: controller.signal }),
            ),
          )
          if (controller.signal.aborted || requestId !== requestSeqRef.current) {
            return
          }
          for (const profile of profileResults) {
            if (profile.status === 'fulfilled' && profile.value?.public_id) {
              artisanProfileCacheRef.current.set(
                profile.value.public_id,
                profile.value,
              )
            }
          }
        }

        setFetchState((current) => {
          if (current.key !== activeKey || current.status !== 'ready') {
            return current
          }
          return {
            ...current,
            offers: mergeCachedDetails(current.offers),
          }
        })
      })
      .catch((error) => {
        if (error?.isAborted || requestId !== requestSeqRef.current) return
        setFetchState({
          status: 'error',
          key: activeKey,
          offers: [],
          error:
            error?.message ||
            'Unable to load artisan offers. Please try again.',
        })
      })

    return () => controller.abort()
  }, [
    designId,
    appliedMin,
    appliedMax,
    appliedValidation,
    reloadCounter,
  ])

  const effectiveStatus = !appliedValidation.valid
    ? 'invalid_filter'
    : fetchState.key === queryKey
      ? fetchState.status
      : 'loading'

  const offers = useMemo(
    () =>
      effectiveStatus === 'ready' ? fetchState.offers : [],
    [effectiveStatus, fetchState.offers],
  )

  const hasStockMetadata = useMemo(
    () => offers.some((o) => typeof o.stock === 'number'),
    [offers],
  )

  const sortedOffers = useMemo(() => {
    const copy = [...offers]
    if (sortBy === 'price_asc') {
      copy.sort((a, b) => (a.price_inr ?? 0) - (b.price_inr ?? 0))
    } else if (sortBy === 'price_desc') {
      copy.sort((a, b) => (b.price_inr ?? 0) - (a.price_inr ?? 0))
    } else if (sortBy === 'stock_desc') {
      const rank = (o) => {
        if (typeof o.stock !== 'number') return 1
        return o.stock > 0 ? 0 : 2
      }
      copy.sort((a, b) => {
        const diff = rank(a) - rank(b)
        if (diff !== 0) return diff
        return (b.stock ?? -1) - (a.stock ?? -1)
      })
    }
    return copy
  }, [offers, sortBy])

  return (
    <section
      id="artisan-offers"
      className={styles.section}
      aria-labelledby="available-offers-heading"
    >
      <div className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Approved Seller Listings</p>
          <h2 id="available-offers-heading" className={styles.heading}>
            Available Artisan Offers
          </h2>
          <p className={styles.trustNote}>
            Compare offers from approved sellers for this craft design. Seller
            approval confirms artisan account onboarding and does not certify
            individual product authenticity.
          </p>
        </div>

        {effectiveStatus === 'ready' ? (
          <p className={styles.countBadge} aria-live="polite">
            Showing {sortedOffers.length} artisan{' '}
            {sortedOffers.length === 1 ? 'offer' : 'offers'}
          </p>
        ) : null}
      </div>

      {/* Price Filter & Client-Side Sort Toolbar */}
      <form
        className={styles.toolbar}
        onSubmit={handleApplyFilter}
        noValidate
        aria-label="Filter and sort artisan offers"
      >
        <div className={styles.priceGroup}>
          <div className={styles.fieldGroup}>
            <label htmlFor={minInputId} className={styles.fieldLabel}>
              Min Price (INR ₹)
            </label>
            <input
              id={minInputId}
              name="min_price_inr"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={draftMin}
              onChange={(event) => handleMinChange(event.target.value)}
              placeholder="e.g. 1500"
              className={styles.numberInput}
              aria-invalid={displayedValidationError ? 'true' : undefined}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor={maxInputId} className={styles.fieldLabel}>
              Max Price (INR ₹)
            </label>
            <input
              id={maxInputId}
              name="max_price_inr"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={draftMax}
              onChange={(event) => handleMaxChange(event.target.value)}
              placeholder="e.g. 2500"
              className={styles.numberInput}
              aria-invalid={displayedValidationError ? 'true' : undefined}
            />
          </div>

          <div className={styles.filterButtons}>
            <Button type="submit" variant="primary" size="md">
              Apply
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handleClearFilters}
              disabled={!hasDraftInput && !hasAppliedPriceFilter}
            >
              Clear
            </Button>
          </div>
        </div>

        <div className={styles.sortGroup}>
          <label htmlFor={sortSelectId} className={styles.fieldLabel}>
            Sort offers
          </label>
          <select
            id={sortSelectId}
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
            className={styles.selectInput}
          >
            <option value="default">Default</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            {hasStockMetadata ? (
              <option value="stock_desc">In Stock First</option>
            ) : null}
          </select>
        </div>

        {displayedValidationError ? (
          <p className={styles.validationError} role="alert">
            {displayedValidationError}
          </p>
        ) : null}
      </form>

      {/* Independent Offer States */}
      {effectiveStatus === 'loading' ? (
        <OffersSkeleton />
      ) : effectiveStatus === 'invalid_filter' ? (
        <EmptyState
          title="Invalid price filter range."
          description={displayedValidationError}
          action={
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleClearFilters}
            >
              Clear Price Filter
            </Button>
          }
        />
      ) : effectiveStatus === 'error' ? (
        <ErrorState
          title="Unable to load artisan offers. Please try again."
          message={fetchState.error}
          onRetry={handleRetryOffers}
        />
      ) : sortedOffers.length === 0 ? (
        hasAppliedPriceFilter ? (
          <EmptyState
            title="No offers match your selected price range."
            description="Try widening your minimum or maximum rupee limit, or clear the price filter to view all offers."
            action={
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleClearFilters}
              >
                Clear Price Filter
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="No artisan offers are currently listed for this craft design."
            description="Explore other traditional craft designs across Uttar Pradesh while artisans add listings here."
            action={
              <Button as={Link} to="/crafts" variant="outline" size="sm">
                Back to Explore Crafts
              </Button>
            }
          />
        )
      ) : (
        <div className={styles.resultsStack}>
          {/* Offer Cards Grid (Also serves as stacked comparison cards on mobile) */}
          <div className={styles.offersGrid}>
            {sortedOffers.map((offer) => {
              const isOutOfStock =
                typeof offer.stock === 'number' && offer.stock <= 0

              return (
                <article key={offer.offer_id} className={styles.offerCard}>
                  <div className={styles.offerCardTop}>
                    <div>
                      <p className={styles.offerMeta}>
                        <span>Offer #{offer.offer_id}</span>
                        {offer.district ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{offer.district}</span>
                          </>
                        ) : null}
                      </p>
                      <h3 className={styles.artisanName}>
                        {offer.artisan_name}
                      </h3>
                      {offer.material ? (
                        <p className={styles.offerSubmeta}>
                          Material: {offer.material}
                        </p>
                      ) : null}
                    </div>

                    <div className={styles.priceColumn}>
                      <p className={styles.priceValue}>
                        {formatPriceInr(offer.price_inr)}
                      </p>
                      <p
                        className={[
                          styles.stockText,
                          isOutOfStock
                            ? styles.stockOut
                            : typeof offer.stock === 'number'
                              ? styles.stockAvailable
                              : styles.stockUnknown,
                        ].join(' ')}
                      >
                        {formatStockLabel(offer.stock)}
                      </p>
                    </div>
                  </div>

                  <div className={styles.badgeRow}>
                    <SellerStatusBadge status={offer.seller_status} />
                    <ProductEvidenceBadge
                      status={offer.product_evidence_status}
                    />
                  </div>

                  {offer.evidence_summary ? (
                    <p className={styles.evidenceNote}>
                      <span className={styles.evidenceNoteLabel}>
                        Evidence note:
                      </span>{' '}
                      {offer.evidence_summary}
                    </p>
                  ) : null}

                  <div className={styles.offerCardFooter}>
                    {offer.provenance_url ? (
                      <Link
                        to={offer.provenance_url}
                        className={styles.provenanceLink}
                      >
                        View Provenance →
                      </Link>
                    ) : (
                      <span className={styles.provenanceUnavailable}>
                        Provenance record unavailable
                      </span>
                    )}

                    <Button
                      as={Link}
                      to={`/offers/${offer.offer_id}`}
                      variant="primary"
                      size="sm"
                    >
                      View Offer
                    </Button>
                  </div>
                </article>
              )
            })}
          </div>

          {/* Side-by-Side Comparison Table (Desktop & Tablet when 2+ offers) */}
          {sortedOffers.length >= 2 ? (
            <div className={styles.comparisonBlock}>
              <div className={styles.comparisonHeader}>
                <h3 className={styles.comparisonTitle}>
                  Side-by-Side Offer Comparison
                </h3>
                <p className={styles.comparisonSub}>
                  Verified listing attributes returned for this craft design.
                </p>
              </div>

              <div className={styles.tableScrollContainer}>
                <table className={styles.comparisonTable}>
                  <thead>
                    <tr>
                      <th scope="col">Artisan</th>
                      <th scope="col">Price</th>
                      <th scope="col">Stock</th>
                      <th scope="col">Seller Status</th>
                      <th scope="col">Product Evidence</th>
                      <th scope="col">Provenance</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedOffers.map((offer) => {
                      const isOutOfStock =
                        typeof offer.stock === 'number' && offer.stock <= 0

                      return (
                        <tr key={offer.offer_id}>
                          <th scope="row" className={styles.tableArtisanCell}>
                            <span className={styles.tableArtisanName}>
                              {offer.artisan_name}
                            </span>
                            <span className={styles.tableArtisanMeta}>
                              {[offer.district, offer.material]
                                .filter(Boolean)
                                .join(' · ') || `Offer #${offer.offer_id}`}
                            </span>
                          </th>
                          <td className={styles.tablePriceCell}>
                            {formatPriceInr(offer.price_inr)}
                          </td>
                          <td>
                            <span
                              className={
                                isOutOfStock
                                  ? styles.stockOut
                                  : typeof offer.stock === 'number'
                                    ? styles.stockAvailable
                                    : styles.stockUnknown
                              }
                            >
                              {formatStockLabel(offer.stock)}
                            </span>
                          </td>
                          <td>
                            <SellerStatusBadge status={offer.seller_status} />
                          </td>
                          <td>
                            <ProductEvidenceBadge
                              status={offer.product_evidence_status}
                            />
                          </td>
                          <td>
                            {offer.provenance_url ? (
                              <Link
                                to={offer.provenance_url}
                                className={styles.provenanceLink}
                              >
                                View Provenance →
                              </Link>
                            ) : (
                              <span className={styles.provenanceUnavailable}>
                                —
                              </span>
                            )}
                          </td>
                          <td>
                            <Button
                              as={Link}
                              to={`/offers/${offer.offer_id}`}
                              variant="outline"
                              size="sm"
                            >
                              View Offer
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
