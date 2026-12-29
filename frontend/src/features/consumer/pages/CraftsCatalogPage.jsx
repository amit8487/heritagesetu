import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, EmptyState, ErrorState } from '../../../components/ui'
import { getCraftDocumentary } from '../data/craftDocumentaries.js'
import {
  fetchCraftDesigns,
  groupDesignsByCategory,
} from '../services/consumerCatalogService.js'
import { findCategoryBySlug } from '../utils/craftSlug.js'
import { getEditorialCraftContextMedia } from '../utils/editorialMedia.js'
import styles from './CraftsCatalogPage.module.css'

function CategoriesHubSkeleton() {
  return (
    <div
      className={styles.categoryGrid}
      role="status"
      aria-label="Loading ODOP craft categories"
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
      <span className="sr-only">Loading craft categories…</span>
    </div>
  )
}

function CategoryHubCard({ category, index }) {
  const [imageFailed, setImageFailed] = useState(false)
  const documentary = getCraftDocumentary(
    category.craft,
    category.slug,
    category.districts,
  )
  const fallbackMedia = getEditorialCraftContextMedia(
    category.representativeDesign,
    index,
  )
  const cardMedia = documentary?.heroMedia || fallbackMedia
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

  const searchText = searchParams.get('q') || ''
  const selectedDistrict = searchParams.get('district') || ''
  const legacyCraftParam = searchParams.get('craft') || ''
  const hasActiveFilters = Boolean(searchText.trim() || selectedDistrict)

  const [designs, setDesigns] = useState([])
  const [status, setStatus] = useState('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadCounter, setReloadCounter] = useState(0)

  const requestSequenceRef = useRef(0)
  const searchParamsRef = useRef(searchParams)

  useEffect(() => {
    searchParamsRef.current = searchParams
  }, [searchParams])

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Explore Crafts — HeritageSetu'
    return () => {
      document.title = previousTitle
    }
  }, [])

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

  const updateUrlParam = useCallback(
    (key, nextValue) => {
      const next = new URLSearchParams(searchParamsRef.current)
      next.delete('craft')
      if (nextValue) {
        next.set(key, nextValue)
      } else {
        next.delete(key)
      }
      searchParamsRef.current = next
      setSearchParams(next, { replace: true })
    },
    [setSearchParams],
  )

  const handleClearFilters = useCallback(() => {
    const empty = new URLSearchParams()
    searchParamsRef.current = empty
    setSearchParams(empty, { replace: true })
  }, [setSearchParams])

  const handleRetry = useCallback(() => {
    setStatus('loading')
    setErrorMessage('')
    setReloadCounter((count) => count + 1)
  }, [])

  const visibleCategories = useMemo(() => {
    const query = searchText.trim().toLowerCase()
    return allCategories.filter((category) => {
      if (selectedDistrict) {
        const matchesDistrict = category.districts.some(
          (d) => d.toLowerCase() === selectedDistrict.toLowerCase(),
        )
        if (!matchesDistrict) return false
      }

      if (!query) return true

      const documentary = getCraftDocumentary(
        category.craft,
        category.slug,
        category.districts,
      )
      const haystack = [
        category.craft,
        category.districtLabel,
        documentary.tagline,
        ...category.designs.map(
          (d) => `${d.design_title || d.craft_name} ${d.description}`,
        ),
      ]
        .join(' ')
        .toLowerCase()

      return haystack.includes(query)
    })
  }, [allCategories, selectedDistrict, searchText])

  const isCatalogTrulyEmpty =
    status === 'ready' && allCategories.length === 0 && !hasActiveFilters

  const isNoMatches =
    status === 'ready' &&
    visibleCategories.length === 0 &&
    !isCatalogTrulyEmpty

  const countText =
    status === 'ready'
      ? `Showing ${visibleCategories.length} ODOP craft ${visibleCategories.length === 1 ? 'category' : 'categories'}`
      : ''

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Uttar Pradesh Living Craft Traditions</p>
        <h1 className={styles.title}>Explore Crafts</h1>
        <p className={styles.subtitle}>
          Discover traditional crafts from across Uttar Pradesh.
        </p>
      </header>

      <section className={styles.toolbar} aria-label="Filter craft categories">
        <div className={styles.controlsGrid}>
          <div className={styles.searchField}>
            <label htmlFor={searchInputId} className={styles.controlLabel}>
              Search
            </label>
            <input
              id={searchInputId}
              name="q"
              type="search"
              className={styles.input}
              placeholder="Search crafts..."
              value={searchText}
              onChange={(event) => updateUrlParam('q', event.target.value)}
            />
          </div>

          <div className={styles.selectField}>
            <label htmlFor={districtSelectId} className={styles.controlLabel}>
              District
            </label>
            <select
              id={districtSelectId}
              name="district"
              className={styles.select}
              value={selectedDistrict}
              onChange={(event) => updateUrlParam('district', event.target.value)}
            >
              <option value="">All districts</option>
              {districtOptions.map((district) => (
                <option key={district} value={district}>
                  {district}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.clearWrap}>
            <Button
              variant="outline"
              size="md"
              disabled={!hasActiveFilters}
              onClick={handleClearFilters}
            >
              Clear Filters
            </Button>
          </div>
        </div>

        {status === 'ready' ? (
          <div className={styles.metaBar}>
            <p className={styles.resultCount} role="status">
              {countText}
            </p>
          </div>
        ) : null}
      </section>

      <section aria-label="ODOP Craft Categories">
        {status === 'loading' ? (
          <CategoriesHubSkeleton />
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
            title="No craft categories match your search."
            description="Try adjusting your search keywords or clearing your active district filter."
            action={
              <Button
                variant="primary"
                size="sm"
                onClick={handleClearFilters}
              >
                Clear Filters
              </Button>
            }
          />
        ) : (
          <div className={styles.categoryGrid}>
            {visibleCategories.map((category, index) => (
              <CategoryHubCard
                key={category.slug}
                category={category}
                index={index}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default CraftsCatalogPage
