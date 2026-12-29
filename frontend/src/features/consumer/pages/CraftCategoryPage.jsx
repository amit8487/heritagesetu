import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button, EmptyState, ErrorState } from '../../../components/ui'
import { CraftDesignCard } from '../components/CraftDesignCard.jsx'
import { CraftDocumentaryTimeline } from '../components/CraftDocumentaryTimeline.jsx'
import {
  DOCUMENTARY_HERITAGE_DISCLAIMER,
  getCraftDocumentary,
} from '../data/craftDocumentaries.js'
import {
  fetchCraftDesigns,
  groupDesignsByCategory,
} from '../services/consumerCatalogService.js'
import { findCategoryBySlug } from '../utils/craftSlug.js'
import { getEditorialCraftContextMedia } from '../utils/editorialMedia.js'
import styles from './CraftCategoryPage.module.css'

const SPECIALIZED_DOCUMENTARY_SLUGS = new Set([
  'banarasi-saree',
  'bhadohi-carpet',
  'kannauj-attar',
  'lucknow-chikankari',
  'moradabad-brassware',
  'khurja-pottery',
  'saharanpur-wood-carving',
])

function CategoryHeroSkeleton() {
  return (
    <div
      className={styles.page}
      role="status"
      aria-label="Loading craft documentary and designs"
    >
      <div className={styles.skeletonBreadcrumb} />
      <div className={styles.heroGrid}>
        <div className={styles.skeletonCopy}>
          <div className={styles.skeletonShort} />
          <div className={styles.skeletonTitle} />
          <div className={styles.skeletonLine} />
          <div className={styles.skeletonLine} />
        </div>
        <div className={styles.skeletonMedia} />
      </div>
      <span className="sr-only">Loading craft category…</span>
    </div>
  )
}

function ListingsSkeleton() {
  return (
    <div
      className={styles.listingsGrid}
      role="status"
      aria-label="Loading craft designs"
    >
      {[1, 2, 3].map((item) => (
        <div key={item} className={styles.listingSkeletonCard}>
          <div className={styles.listingSkeletonMedia} />
          <div className={styles.listingSkeletonBody}>
            <div className={styles.skeletonShort} />
            <div className={styles.skeletonTitle} />
            <div className={styles.skeletonLine} />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading craft designs…</span>
    </div>
  )
}

function CraftCategoryContent({ craftSlug }) {
  const searchInputId = useId()
  const [searchQuery, setSearchQuery] = useState('')
  const [reloadCount, setReloadCount] = useState(0)
  const [listingsReloadCount, setListingsReloadCount] = useState(0)

  const [categoryMeta, setCategoryMeta] = useState(null)
  const [categoryStatus, setCategoryStatus] = useState('loading')
  const [categoryError, setCategoryError] = useState('')

  const [designs, setDesigns] = useState([])
  const [listingsStatus, setListingsStatus] = useState('loading')
  const [listingsError, setListingsError] = useState('')

  const listingsSeqRef = useRef(0)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [craftSlug])

  // Step 1: Resolve canonical craft category metadata from live GET /designs
  useEffect(() => {
    const controller = new AbortController()

    fetchCraftDesigns({ signal: controller.signal })
      .then((allItems) => {
        const categories = groupDesignsByCategory(allItems)
        const matched = findCategoryBySlug(craftSlug, categories)

        if (!matched) {
          setCategoryMeta(null)
          setCategoryStatus('not_found')
          return
        }

        setCategoryMeta(matched)
        setCategoryStatus('ready')
      })
      .catch((error) => {
        if (error?.isAborted) return
        setCategoryError(
          error?.message ||
            'Unable to load craft designs. Please try again.',
        )
        setCategoryStatus('error')
      })

    return () => controller.abort()
  }, [craftSlug, reloadCount])

  // Step 2: Fetch specific category designs from GET /designs?craft=<craftName>
  useEffect(() => {
    if (categoryStatus !== 'ready' || !categoryMeta?.craft) return undefined

    const requestId = ++listingsSeqRef.current
    const controller = new AbortController()

    fetchCraftDesigns({
      craft: categoryMeta.craft,
      signal: controller.signal,
    })
      .then((items) => {
        if (requestId !== listingsSeqRef.current) return
        setDesigns(items)
        setListingsError('')
        setListingsStatus('ready')
      })
      .catch((error) => {
        if (error?.isAborted || requestId !== listingsSeqRef.current) return
        setListingsError(
          error?.message || 'Unable to load craft designs. Please try again.',
        )
        setListingsStatus('error')
      })

    return () => controller.abort()
  }, [categoryStatus, categoryMeta?.craft, listingsReloadCount])

  useEffect(() => {
    if (!categoryMeta?.craft) return undefined
    const previousTitle = document.title
    document.title = `${categoryMeta.craft} — HeritageSetu`
    return () => {
      document.title = previousTitle
    }
  }, [categoryMeta?.craft])

  const handleRetryCategory = useCallback(() => {
    setCategoryStatus('loading')
    setCategoryError('')
    setReloadCount((count) => count + 1)
  }, [])

  const handleRetryListings = useCallback(() => {
    setListingsStatus('loading')
    setListingsError('')
    setListingsReloadCount((count) => count + 1)
  }, [])

  const filteredDesigns = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return designs

    return designs.filter((design) => {
      const haystack =
        `${design.design_title || design.craft_name} ${design.district} ${design.description}`.toLowerCase()
      return haystack.includes(query)
    })
  }, [designs, searchQuery])

  if (categoryStatus === 'loading') {
    return <CategoryHeroSkeleton />
  }

  if (categoryStatus === 'not_found') {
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
              Not Found
            </li>
          </ol>
        </nav>

        <EmptyState
          title="Craft category not found."
          description="We could not find an ODOP craft category matching this link."
          action={
            <Button as={Link} to="/crafts" variant="primary" size="md">
              Back to Explore Crafts
            </Button>
          }
        />
      </div>
    )
  }

  if (categoryStatus === 'error' || !categoryMeta) {
    return (
      <div className={styles.page}>
        <ErrorState
          title="Unable to load craft designs. Please try again."
          message={categoryError}
          onRetry={handleRetryCategory}
          action={
            <Button as={Link} to="/crafts" variant="outline" size="sm">
              Back to Explore Crafts
            </Button>
          }
        />
      </div>
    )
  }

  const documentary = getCraftDocumentary(
    categoryMeta.craft,
    categoryMeta.slug,
    categoryMeta.districts,
  )
  const matchedCategoryMedia = getEditorialCraftContextMedia(
    {
      craft_category: categoryMeta.craft,
      craft_name: categoryMeta.craft,
      district: categoryMeta.districts?.[0] || '',
    },
    { mode: 'category' },
  )
  const heroMedia = SPECIALIZED_DOCUMENTARY_SLUGS.has(categoryMeta.slug)
    ? documentary.heroMedia
    : matchedCategoryMedia
  const eyebrowText = [
    categoryMeta.districtLabel,
    'Living Craft Documentary',
  ]
    .filter(Boolean)
    .join(' · ')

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
          <li className={styles.breadcrumbCurrent} aria-current="page">
            {categoryMeta.craft}
          </li>
        </ol>
      </nav>

      {/* Part A: Documentary Opening Hero */}
      <section className={styles.heroSection} aria-labelledby="craft-category-heading">
        <div className={styles.heroGrid}>
          <div className={styles.heroContent}>
            <p className={styles.heroEyebrow}>{eyebrowText}</p>
            <h1 id="craft-category-heading" className={styles.heroTitle}>
              {categoryMeta.craft}
            </h1>
            <p className={styles.heroLead}>{documentary.heroLead}</p>

            <div className={styles.heroActions}>
              <a href="#listings" className={styles.jumpLink}>
                <span>Skip to Available {categoryMeta.craft} Designs</span>
                <span aria-hidden="true">↓</span>
              </a>
            </div>
          </div>

          <figure className={styles.heroFigure}>
            <div className={styles.heroMediaFrame}>
              <img
                src={heroMedia.src}
                alt={heroMedia.alt}
                className={styles.heroImage}
                decoding="async"
                style={
                  heroMedia.objectPosition
                    ? { objectPosition: heroMedia.objectPosition }
                    : undefined
                }
              />
              <span className={styles.heroTag}>
                Representative craft imagery
              </span>
            </div>
          </figure>
        </div>
      </section>

      {/* Part A (continued): 4-Stage Scroll-Unfolding Documentary Journey */}
      <CraftDocumentaryTimeline
        craftName={categoryMeta.craft}
        stages={documentary.stages}
        heritageNote={DOCUMENTARY_HERITAGE_DISCLAIMER}
      />

      {/* Part B: Specific Design Listings in This Craft Category */}
      <section
        id="listings"
        className={styles.listingsSection}
        aria-labelledby="category-listings-heading"
      >
        <div className={styles.listingsHeader}>
          <div>
            <p className={styles.listingsEyebrow}>Available Designs</p>
            <h2 id="category-listings-heading" className={styles.listingsHeading}>
              Explore {categoryMeta.craft} Designs
            </h2>
            <p className={styles.listingsSub}>
              Each card represents a distinct traditional craft design—select a
              design to inspect cultural context and compare multiple artisans
              offering that exact design.
            </p>
          </div>

          {listingsStatus === 'ready' ? (
            <p className={styles.countBadge} role="status">
              Showing {filteredDesigns.length}{' '}
              {filteredDesigns.length === 1 ? 'design' : 'designs'}
            </p>
          ) : null}
        </div>

        <div className={styles.searchToolbar}>
          <label htmlFor={searchInputId} className={styles.searchLabel}>
            Filter within {categoryMeta.craft}
          </label>
          <div className={styles.searchRow}>
            <input
              id={searchInputId}
              type="search"
              className={styles.searchInput}
              placeholder={`Search within ${categoryMeta.craft}...`}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
            {searchQuery.trim() ? (
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setSearchQuery('')}
              >
                Clear Search
              </Button>
            ) : null}
          </div>
        </div>

        {listingsStatus === 'loading' ? (
          <ListingsSkeleton />
        ) : listingsStatus === 'error' ? (
          <ErrorState
            title="Unable to load craft designs. Please try again."
            message={listingsError}
            onRetry={handleRetryListings}
          />
        ) : designs.length === 0 ? (
          <EmptyState
            title="No designs are currently listed in this craft category."
            description="Explore other Uttar Pradesh craft traditions or visit the Cultural Guide."
            action={
              <Button as={Link} to="/crafts" variant="outline" size="sm">
                Back to Explore Crafts
              </Button>
            }
          />
        ) : filteredDesigns.length === 0 ? (
          <EmptyState
            title="No designs match your search."
            description={`Try clearing your search inside ${categoryMeta.craft} to view all available designs.`}
            action={
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setSearchQuery('')}
              >
                Clear Search
              </Button>
            }
          />
        ) : (
          <div className={styles.listingsGrid}>
            {filteredDesigns.map((design) => (
              <CraftDesignCard
                key={design.design_id}
                design={design}
                variant="grid"
                headingAs="h3"
                ctaLabel="Compare Artisans & View Details"
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export function CraftCategoryPage() {
  const { craftSlug } = useParams()
  return (
    <CraftCategoryContent key={craftSlug || 'missing'} craftSlug={craftSlug} />
  )
}

export default CraftCategoryPage
