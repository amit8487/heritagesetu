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

const SORT_LABELS = {
  default: 'Default',
  price_asc: 'Price: Low to High',
  price_desc: 'Price: High to Low',
  stock_desc: 'In Stock First',
}

function FilterIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 7H20M4 12H20M4 17H20"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle
        cx="9"
        cy="7"
        r="2"
        fill="var(--hs-color-surface)"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <circle
        cx="15"
        cy="12"
        r="2"
        fill="var(--hs-color-surface)"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <circle
        cx="10"
        cy="17"
        r="2"
        fill="var(--hs-color-surface)"
        stroke="currentColor"
        strokeWidth="1.75"
      />
    </svg>
  )
}

function SortIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M7 17V7M7 7L4 10M7 7L10 10"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17 7V17M17 17L14 14M17 17L20 14"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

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

function buildPriceChipLabel(appliedMin, appliedMax) {
  const hasMin = Boolean(appliedMin.trim())
  const hasMax = Boolean(appliedMax.trim())
  const formatRaw = (val) => {
    const num = Number(val)
    return Number.isFinite(num) ? INR_FORMATTER.format(num) : `₹${val}`
  }
  if (hasMin && hasMax) return `${formatRaw(appliedMin)} – ${formatRaw(appliedMax)}`
  if (hasMin) return `Min ${formatRaw(appliedMin)}`
  if (hasMax) return `Max ${formatRaw(appliedMax)}`
  return ''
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
  const filterPanelId = useId()
  const sortPanelId = useId()

  const appliedMin =
    searchParams.get('min_price_inr') ?? searchParams.get('min_price') ?? ''
  const appliedMax =
    searchParams.get('max_price_inr') ?? searchParams.get('max_price') ?? ''
  const appliedKey = `${appliedMin}|${appliedMax}`

  const [openPanel, setOpenPanel] = useState(null) // 'filter' | 'sort' | null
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
  const toolbarWrapRef = useRef(null)
  const filterTriggerRef = useRef(null)
  const sortTriggerRef = useRef(null)

  useEffect(() => {
    searchParamsRef.current = searchParams
  }, [searchParams])

  useEffect(() => {
    if (!openPanel) return undefined

    const handlePointerDown = (event) => {
      if (
        toolbarWrapRef.current &&
        !toolbarWrapRef.current.contains(event.target)
      ) {
        setOpenPanel(null)
      }
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        const closingWhich = openPanel
        setOpenPanel(null)
        if (closingWhich === 'filter') {
          filterTriggerRef.current?.focus()
        } else if (closingWhich === 'sort') {
          sortTriggerRef.current?.focus()
        }
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [openPanel])

  const activePriceFilterCount =
    (appliedMin.trim() ? 1 : 0) + (appliedMax.trim() ? 1 : 0)
  const hasAppliedPriceFilter = activePriceFilterCount > 0
  const hasDraftInput = Boolean(draftMin.trim() || draftMax.trim())
  const isCustomSortActive = sortBy !== 'default'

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

  const handleToggleFilter = () => {
    if (openPanel !== 'filter') {
      setDraftEdits({
        baseKey: appliedKey,
        min: appliedMin,
        max: appliedMax,
        validationError: '',
      })
    }
    setOpenPanel((prev) => (prev === 'filter' ? null : 'filter'))
  }

  const handleToggleSort = () => {
    setOpenPanel((prev) => (prev === 'sort' ? null : 'sort'))
  }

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
    setOpenPanel(null)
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
    setOpenPanel(null)
  }, [hasAppliedPriceFilter, updatePriceParams])

  const handleSelectSort = (optionValue) => {
    setSortBy(optionValue)
    setOpenPanel(null)
    sortTriggerRef.current?.focus()
  }

  const handleClearAllToolbar = useCallback(() => {
    setDraftEdits({
      baseKey: '|',
      min: '',
      max: '',
      validationError: '',
    })
    if (hasAppliedPriceFilter) {
      updatePriceParams('', '')
    }
    setSortBy('default')
    setOpenPanel(null)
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
    () => (effectiveStatus === 'ready' ? fetchState.offers : []),
    [effectiveStatus, fetchState.offers],
  )

  const hasStockMetadata = useMemo(
    () => offers.some((o) => typeof o.stock === 'number'),
    [offers],
  )

  const sortOptions = useMemo(() => {
    const base = [
      { value: 'default', label: SORT_LABELS.default },
      { value: 'price_asc', label: SORT_LABELS.price_asc },
      { value: 'price_desc', label: SORT_LABELS.price_desc },
    ]
    if (hasStockMetadata) {
      base.push({ value: 'stock_desc', label: SORT_LABELS.stock_desc })
    }
    return base
  }, [hasStockMetadata])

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

  const priceChipLabel = buildPriceChipLabel(appliedMin, appliedMax)
  const filterAriaLabel =
    activePriceFilterCount > 0
      ? `Filter offers (${activePriceFilterCount} active)`
      : 'Filter offers'
  const sortAriaLabel = isCustomSortActive
    ? `Sort offers (${SORT_LABELS[sortBy]} active)`
    : 'Sort offers'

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
      </div>

      {/* Compact Utility Row + Expandable Filter & Sort Icon Controls */}
      <div ref={toolbarWrapRef} className={styles.utilityWrap}>
        <div className={styles.utilityBar}>
          <div className={styles.utilitySummary}>
            {effectiveStatus === 'ready' ? (
              <p className={styles.countText} aria-live="polite">
                Showing {sortedOffers.length} artisan{' '}
                {sortedOffers.length === 1 ? 'offer' : 'offers'}
              </p>
            ) : (
              <p className={styles.countTextMuted}>Artisan offers</p>
            )}

            {hasAppliedPriceFilter || isCustomSortActive ? (
              <div
                className={styles.activeChipsRow}
                aria-label="Active offer filters and sorting"
              >
                {hasAppliedPriceFilter && priceChipLabel ? (
                  <button
                    type="button"
                    className={styles.activeChip}
                    onClick={handleClearFilters}
                    aria-label={`Remove price filter: ${priceChipLabel}`}
                  >
                    <span>{priceChipLabel}</span>
                    <span className={styles.chipRemove} aria-hidden="true">
                      ×
                    </span>
                  </button>
                ) : null}

                {isCustomSortActive ? (
                  <button
                    type="button"
                    className={styles.activeChip}
                    onClick={() => setSortBy('default')}
                    aria-label={`Remove sort: ${SORT_LABELS[sortBy]}`}
                  >
                    <span>{SORT_LABELS[sortBy]}</span>
                    <span className={styles.chipRemove} aria-hidden="true">
                      ×
                    </span>
                  </button>
                ) : null}

                {hasAppliedPriceFilter && isCustomSortActive ? (
                  <button
                    type="button"
                    className={styles.clearInlineLink}
                    onClick={handleClearAllToolbar}
                  >
                    Clear
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className={styles.utilityControls}>
            <button
              ref={filterTriggerRef}
              type="button"
              className={[
                styles.iconBtn,
                openPanel === 'filter' ? styles.iconBtnOpen : '',
                hasAppliedPriceFilter ? styles.iconBtnActive : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-label={filterAriaLabel}
              title="Filter offers by price"
              aria-expanded={openPanel === 'filter'}
              aria-controls={filterPanelId}
              onClick={handleToggleFilter}
            >
              <FilterIcon />
              {activePriceFilterCount > 0 ? (
                <span className={styles.iconCountBadge} aria-hidden="true">
                  {activePriceFilterCount}
                </span>
              ) : null}
            </button>

            <button
              ref={sortTriggerRef}
              type="button"
              className={[
                styles.iconBtn,
                openPanel === 'sort' ? styles.iconBtnOpen : '',
                isCustomSortActive ? styles.iconBtnActive : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-label={sortAriaLabel}
              title="Sort offers"
              aria-expanded={openPanel === 'sort'}
              aria-controls={sortPanelId}
              aria-haspopup="menu"
              onClick={handleToggleSort}
            >
              <SortIcon />
              {isCustomSortActive ? (
                <span className={styles.iconDotBadge} aria-hidden="true" />
              ) : null}
            </button>
          </div>
        </div>

        {/* Expandable Price Filter Popover */}
        <form
          id={filterPanelId}
          className={styles.filterPopover}
          hidden={openPanel !== 'filter'}
          onSubmit={handleApplyFilter}
          noValidate
          aria-label="Filter offers by price range"
        >
          <div className={styles.popoverHeader}>
            <h3 className={styles.popoverTitle}>Filter by Price</h3>
          </div>

          <div className={styles.priceInputsGrid}>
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
          </div>

          {displayedValidationError ? (
            <p className={styles.validationError} role="alert">
              {displayedValidationError}
            </p>
          ) : null}

          <div className={styles.popoverActions}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClearFilters}
              disabled={!hasDraftInput && !hasAppliedPriceFilter}
            >
              Clear
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Apply
            </Button>
          </div>
        </form>

        {/* Expandable Sort Popover Menu */}
        <div
          id={sortPanelId}
          className={styles.sortPopover}
          role="menu"
          aria-label="Sort artisan offers"
          hidden={openPanel !== 'sort'}
        >
          <p className={styles.popoverMenuLabel}>Sort Offers</p>
          <div className={styles.sortMenuList}>
            {sortOptions.map((option) => {
              const isSelected = sortBy === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  className={[
                    styles.sortOptionBtn,
                    isSelected ? styles.sortOptionSelected : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => handleSelectSort(option.value)}
                >
                  <span>{option.label}</span>
                  {isSelected ? (
                    <span className={styles.sortCheck} aria-hidden="true">
                      ✓
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>
      </div>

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
