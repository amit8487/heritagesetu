import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, EmptyState, ErrorState } from '../../../components/ui'
import { CraftDesignCard } from '../components/CraftDesignCard.jsx'
import { getCraftDocumentary } from '../data/craftDocumentaries.js'
import {
  fetchCraftDesigns,
  groupDesignsByCategory,
} from '../services/consumerCatalogService.js'
import {
  filterCategoriesBySearch,
  filterDesignsBySearch,
} from '../utils/catalogSearch.js'
import { findCategoryBySlug } from '../utils/craftSlug.js'
import { getEditorialCraftContextMedia } from '../utils/editorialMedia.js'
import styles from './CraftsCatalogPage.module.css'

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

function CategoriesHubSkeleton({ label = 'Loading ODOP craft categories' }) {
  return (
    <div
      className={styles.categoryGrid}
      role="status"
      aria-label={label}
    >
      {[1, 2, 3, 4, 5, 6].map((item) => (
        <div key={item} className={styles.skeletonCard}>
          <div className={styles.skeletonMedia} />
          <div className={styles.skeletonBody}>
            <div className={styles.skeletonShort} />
            <div className={styles.skeletonTitle} />
            <div className={styles.skeletonLine} />
            <div className={styles.skeletonLine} />
          </div>
        </div>
      ))}
      <span className="sr-only">{label}…</span>
    </div>
  )
}

function CategoryHubCard({ category }) {
  const [imageFailed, setImageFailed] = useState(false)
  const documentary = getCraftDocumentary(
    category.craft,
    category.slug,
    category.districts,
  )
  const cardMedia = getEditorialCraftContextMedia(
    {
      craft_category: category.craft,
      craft_name: category.craft,
      district: category.districts?.[0] || '',
    },
    { mode: 'category' },
  )
  const hasBackendImage =
    Boolean(category.representativeDesign?.image_url) && !imageFailed
  const imageSrc = hasBackendImage
    ? category.representativeDesign.image_url
    : cardMedia.src
  const imageAlt = hasBackendImage
    ? `${category.craft} traditional craft`
    : cardMedia.alt

  const designLabel = category.designCount === 1 ? 'Design' : 'Designs'

  return (
    <Link
      to={`/crafts/category/${encodeURIComponent(category.slug)}`}
      className={styles.categoryCard}
    >
      <div className={styles.categoryMedia}>
        <img
          src={imageSrc}
          alt={imageAlt}
          className={styles.categoryImage}
          loading="lazy"
          decoding="async"
          style={
            !hasBackendImage && cardMedia.objectPosition
              ? { objectPosition: cardMedia.objectPosition }
              : undefined
          }
          onError={() => {
            if (!imageFailed) setImageFailed(true)
          }}
        />
        {!hasBackendImage ? (
          <span className={styles.contextTag}>Representative craft imagery</span>
        ) : null}
      </div>

      <div className={styles.categoryBody}>
        <div className={styles.categoryTopBlock}>
          <div className={styles.metaLine}>
            {category.districtLabel ? (
              <span className={styles.districtEyebrow}>
                {category.districtLabel}
              </span>
            ) : null}
            <span className={styles.countPill}>
              {category.designCount} {designLabel} Available
            </span>
          </div>

          <h2 className={styles.categoryTitle}>{category.craft}</h2>
          <p className={styles.categoryTagline}>{documentary.tagline}</p>
        </div>

        <span className={styles.categoryCta}>
          Explore Craft Story &amp; Designs →
        </span>
      </div>
    </Link>
  )
}

export function CraftsCatalogPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const searchInputId = useId()
  const districtSelectId = useId()
  const filterPanelId = useId()

  const searchText = searchParams.get('q') || ''
  const trimmedSearch = searchText.trim()
  const selectedDistrict = searchParams.get('district') || ''
  const legacyCraftParam = searchParams.get('craft') || ''
  const isSearchActive = Boolean(trimmedSearch)
  const activeFilterCount =
    (trimmedSearch ? 1 : 0) + (selectedDistrict ? 1 : 0)
  const hasActiveFilters = activeFilterCount > 0

  const urlFilterKey = `${searchText}|${selectedDistrict}`
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [draftFilter, setDraftFilter] = useState({
    baseKey: urlFilterKey,
    search: searchText,
    district: selectedDistrict,
  })

  const draftSearch =
    draftFilter.baseKey === urlFilterKey ? draftFilter.search : searchText
  const draftDistrict =
    draftFilter.baseKey === urlFilterKey
      ? draftFilter.district
      : selectedDistrict

  const [designs, setDesigns] = useState([])
  const [status, setStatus] = useState('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadCounter, setReloadCounter] = useState(0)

  const requestSequenceRef = useRef(0)
  const searchParamsRef = useRef(searchParams)
  const filterToolbarRef = useRef(null)
  const filterTriggerRef = useRef(null)

  useEffect(() => {
    searchParamsRef.current = searchParams
  }, [searchParams])

  useEffect(() => {
    if (!isFilterOpen) return undefined

    const handlePointerDown = (event) => {
      if (
        filterToolbarRef.current &&
        !filterToolbarRef.current.contains(event.target)
      ) {
        setIsFilterOpen(false)
      }
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsFilterOpen(false)
        filterTriggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isFilterOpen])

  useEffect(() => {
    const previousTitle = document.title
    document.title = trimmedSearch
      ? `Search: ${trimmedSearch} — Explore Crafts — HeritageSetu`
      : 'Explore Crafts — HeritageSetu'
    return () => {
      document.title = previousTitle
    }
  }, [trimmedSearch])

  useEffect(() => {
    const requestId = ++requestSequenceRef.current
    const controller = new AbortController()

    fetchCraftDesigns({ signal: controller.signal })
      .then((items) => {
        if (requestId !== requestSequenceRef.current) return
        setDesigns(items)
        setErrorMessage('')
        setStatus('ready')
      })
      .catch((error) => {
        if (error?.isAborted || requestId !== requestSequenceRef.current) {
          return
        }
        setErrorMessage('Unable to load crafts. Please try again.')
        setStatus('error')
      })

    return () => controller.abort()
  }, [reloadCounter])

  const allCategories = useMemo(() => groupDesignsByCategory(designs), [designs])

  // Redirect legacy ?craft=... deep links cleanly to /crafts/category/:craftSlug
  useEffect(() => {
    if (status !== 'ready' || !legacyCraftParam.trim()) return
    const matched = findCategoryBySlug(legacyCraftParam, allCategories)
    if (matched) {
      navigate(`/crafts/category/${encodeURIComponent(matched.slug)}`, {
        replace: true,
      })
    }
  }, [status, legacyCraftParam, allCategories, navigate])

  const districtOptions = useMemo(() => {
    const set = new Set()
    for (const design of designs) {
      if (design?.district) set.add(design.district)
    }
    const collator = new Intl.Collator(undefined, { sensitivity: 'base' })
    const sorted = [...set].sort(collator.compare)
    if (selectedDistrict && !sorted.includes(selectedDistrict)) {
      return [selectedDistrict, ...sorted]
    }
    return sorted
  }, [designs, selectedDistrict])

  const handleToggleFilter = () => {
    if (!isFilterOpen) {
      setDraftFilter({
        baseKey: urlFilterKey,
        search: searchText,
        district: selectedDistrict,
      })
    }
    setIsFilterOpen((prev) => !prev)
  }

  const handleApplyFilters = (event) => {
    event.preventDefault()
    const nextSearch = draftSearch.trim()
    const next = new URLSearchParams(searchParamsRef.current)
    next.delete('craft')

    if (nextSearch) {
      next.set('q', nextSearch)
    } else {
      next.delete('q')
    }

    if (draftDistrict) {
      next.set('district', draftDistrict)
    } else {
      next.delete('district')
    }

    searchParamsRef.current = next
    setDraftFilter({
      baseKey: `${nextSearch}|${draftDistrict}`,
      search: nextSearch,
      district: draftDistrict,
    })
    setSearchParams(next, { replace: true })
    setIsFilterOpen(false)
  }

  const handleClearSearch = useCallback(() => {
    const next = new URLSearchParams(searchParamsRef.current)
    next.delete('q')
    next.delete('craft')
    searchParamsRef.current = next
    setDraftFilter((prev) => ({ ...prev, search: '' }))
    setSearchParams(next, { replace: true })
  }, [setSearchParams])

  const handleRemoveDistrict = useCallback(() => {
    const next = new URLSearchParams(searchParamsRef.current)
    next.delete('district')
    next.delete('craft')
    searchParamsRef.current = next
    setDraftFilter((prev) => ({ ...prev, district: '' }))
    setSearchParams(next, { replace: true })
  }, [setSearchParams])

  const handleClearFilters = useCallback(() => {
    const empty = new URLSearchParams()
    searchParamsRef.current = empty
    setDraftFilter({ baseKey: '|', search: '', district: '' })
    setSearchParams(empty, { replace: true })
    setIsFilterOpen(false)
  }, [setSearchParams])

  const handleRetry = useCallback(() => {
    setStatus('loading')
    setErrorMessage('')
    setReloadCounter((count) => count + 1)
  }, [])

  const visibleCategories = useMemo(() => {
    if (isSearchActive) return []
    return filterCategoriesBySearch(allCategories, {
      query: '',
      district: selectedDistrict,
      getExtraText: (category) =>
        getCraftDocumentary(category.craft, category.slug, category.districts)
          .tagline,
    })
  }, [allCategories, isSearchActive, selectedDistrict])

  const matchingDesigns = useMemo(() => {
    if (!isSearchActive) return []
    return filterDesignsBySearch(designs, {
      query: trimmedSearch,
      district: selectedDistrict,
    })
  }, [designs, isSearchActive, trimmedSearch, selectedDistrict])

  const matchingCategories = useMemo(() => {
    if (!isSearchActive) return []
    return groupDesignsByCategory(matchingDesigns)
  }, [isSearchActive, matchingDesigns])

  const isCatalogTrulyEmpty =
    status === 'ready' && designs.length === 0 && !hasActiveFilters

  const isNoMatches =
    status === 'ready' &&
    !isCatalogTrulyEmpty &&
    (isSearchActive
      ? matchingDesigns.length === 0
      : visibleCategories.length === 0)

  const countText = useMemo(() => {
    if (status !== 'ready') return ''
    if (isSearchActive) {
      const noun = matchingDesigns.length === 1 ? 'design' : 'designs'
      const districtNote = selectedDistrict ? ` in ${selectedDistrict}` : ''
      return `Showing ${matchingDesigns.length} craft ${noun} for “${trimmedSearch}”${districtNote}`
    }
    const catNoun = visibleCategories.length === 1 ? 'category' : 'categories'
    const districtNote = selectedDistrict ? ` in ${selectedDistrict}` : ''
    return `Showing ${visibleCategories.length} ODOP craft ${catNoun}${districtNote}`
  }, [
    status,
    isSearchActive,
    matchingDesigns.length,
    trimmedSearch,
    selectedDistrict,
    visibleCategories.length,
  ])

  const filterButtonLabel =
    activeFilterCount > 0
      ? `Filter crafts (${activeFilterCount} active)`
      : 'Filter crafts'

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Uttar Pradesh Living Craft Traditions</p>
        <h1 className={styles.title}>Explore Crafts</h1>
        <p className={styles.subtitle}>
          {isSearchActive
            ? `Showing craft designs across Uttar Pradesh matching “${trimmedSearch}”. Select any design to compare approved artisan offers.`
            : 'Discover traditional crafts from across Uttar Pradesh.'}
        </p>
      </header>

      {/* Compact Single-Line Utility Bar + Expandable Filter Popover */}
      <div
        ref={filterToolbarRef}
        className={styles.utilityWrap}
      >
        <div className={styles.utilityBar}>
          <div className={styles.utilitySummary}>
            {status === 'ready' ? (
              <p className={styles.resultCount} role="status">
                {countText}
              </p>
            ) : (
              <p className={styles.resultCountMuted}>Loading catalog…</p>
            )}

            {hasActiveFilters ? (
              <div
                className={styles.activeChipsRow}
                aria-label="Active catalog filters"
              >
                {selectedDistrict ? (
                  <button
                    type="button"
                    className={styles.activeChip}
                    onClick={handleRemoveDistrict}
                    aria-label={`Remove district filter: ${selectedDistrict}`}
                  >
                    <span>District: {selectedDistrict}</span>
                    <span className={styles.chipRemove} aria-hidden="true">
                      ×
                    </span>
                  </button>
                ) : null}

                {trimmedSearch ? (
                  <button
                    type="button"
                    className={styles.activeChip}
                    onClick={handleClearSearch}
                    aria-label={`Remove search filter: ${trimmedSearch}`}
                  >
                    <span>Search: {trimmedSearch}</span>
                    <span className={styles.chipRemove} aria-hidden="true">
                      ×
                    </span>
                  </button>
                ) : null}

                <button
                  type="button"
                  className={styles.clearInlineLink}
                  onClick={handleClearFilters}
                >
                  Clear
                </button>
              </div>
            ) : null}
          </div>

          <div className={styles.utilityControls}>
            <button
              ref={filterTriggerRef}
              type="button"
              className={[
                styles.iconBtn,
                isFilterOpen ? styles.iconBtnOpen : '',
                hasActiveFilters ? styles.iconBtnActive : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-label={filterButtonLabel}
              title="Filter crafts"
              aria-expanded={isFilterOpen}
              aria-controls={filterPanelId}
              onClick={handleToggleFilter}
            >
              <FilterIcon />
              {activeFilterCount > 0 ? (
                <span className={styles.iconCountBadge} aria-hidden="true">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
          </div>
        </div>

        <form
          id={filterPanelId}
          className={styles.filterPopover}
          hidden={!isFilterOpen}
          onSubmit={handleApplyFilters}
          noValidate
          aria-label="Filter crafts by district or keyword"
        >
          <div className={styles.popoverHeader}>
            <h2 className={styles.popoverTitle}>Filter Crafts</h2>
          </div>

          <div className={styles.popoverFields}>
            <div className={styles.filterField}>
              <label htmlFor={districtSelectId} className={styles.controlLabel}>
                District
              </label>
              <select
                id={districtSelectId}
                name="district"
                className={styles.select}
                value={draftDistrict}
                onChange={(event) =>
                  setDraftFilter((prev) => ({
                    ...prev,
                    baseKey: urlFilterKey,
                    district: event.target.value,
                  }))
                }
              >
                <option value="">All districts</option>
                {districtOptions.map((district) => (
                  <option key={district} value={district}>
                    {district}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.filterField}>
              <label htmlFor={searchInputId} className={styles.controlLabel}>
                Search crafts
              </label>
              <input
                id={searchInputId}
                name="q"
                type="search"
                className={styles.input}
                placeholder="Search crafts, sarees, attar, brass..."
                value={draftSearch}
                onChange={(event) =>
                  setDraftFilter((prev) => ({
                    ...prev,
                    baseKey: urlFilterKey,
                    search: event.target.value,
                  }))
                }
              />
            </div>
          </div>

          <div className={styles.popoverActions}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClearFilters}
              disabled={!hasActiveFilters && !draftDistrict && !draftSearch.trim()}
            >
              Clear Filters
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Apply Filters
            </Button>
          </div>
        </form>
      </div>

      <section
        aria-label={
          isSearchActive
            ? 'Matching Craft Designs'
            : 'ODOP Craft Categories'
        }
      >
        {status === 'loading' ? (
          <CategoriesHubSkeleton
            label={
              isSearchActive
                ? 'Searching craft designs'
                : 'Loading ODOP craft categories'
            }
          />
        ) : status === 'error' ? (
          <ErrorState
            title="Unable to load crafts. Please try again."
            message={errorMessage}
            onRetry={handleRetry}
          />
        ) : isCatalogTrulyEmpty ? (
          <EmptyState
            title="No crafts are available right now."
            description="Check back soon, or explore regional craft traditions in the Cultural Guide."
            action={
              <Button as={Link} to="/guide" variant="outline" size="sm">
                Discover Cultural Heritage
              </Button>
            }
          />
        ) : isNoMatches ? (
          <EmptyState
            title={
              isSearchActive
                ? `No crafts match "${trimmedSearch}".`
                : 'No craft categories match your filter.'
            }
            description={
              isSearchActive
                ? selectedDistrict
                  ? `No matching craft designs were found in ${selectedDistrict}. Try clearing your search or checking all districts.`
                  : 'Try another craft keyword such as Banarasi, sari, attar, perfume, carpet, peetal, chikan, pottery, or wood.'
                : 'Try clearing your active district filter to view all craft traditions.'
            }
            action={
              isSearchActive ? (
                <div className={styles.emptyActions}>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleClearSearch}
                  >
                    Clear Search
                  </Button>
                  {selectedDistrict ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleClearFilters}
                    >
                      Clear All Filters
                    </Button>
                  ) : null}
                </div>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleClearFilters}
                >
                  Clear Filters
                </Button>
              )
            }
          />
        ) : isSearchActive ? (
          <div className={styles.searchResultsWrap}>
            {matchingCategories.length > 0 ? (
              <div
                className={styles.matchingTraditionsBar}
                aria-label="Matching ODOP craft traditions"
              >
                <span className={styles.matchingTraditionsLabel}>
                  Craft Traditions:
                </span>
                <div className={styles.traditionChips}>
                  {matchingCategories.map((category) => (
                    <Link
                      key={category.slug}
                      to={`/crafts/category/${encodeURIComponent(category.slug)}`}
                      className={styles.traditionChip}
                    >
                      <span>{category.craft}</span>
                      <span className={styles.traditionChipCount}>
                        {category.designCount}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}

            <div className={styles.categoryGrid}>
              {matchingDesigns.map((design) => (
                <CraftDesignCard
                  key={design.design_id}
                  design={design}
                  variant="grid"
                  headingAs="h2"
                  ctaLabel="View Design & Offers"
                />
              ))}
            </div>
          </div>
        ) : (
          <div className={styles.categoryGrid}>
            {visibleCategories.map((category) => (
              <CategoryHubCard key={category.slug} category={category} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default CraftsCatalogPage
