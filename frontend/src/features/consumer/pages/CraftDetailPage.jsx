import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button, EmptyState, ErrorState } from '../../../components/ui'
import { CraftDesignCard } from '../components/CraftDesignCard.jsx'
import { DesignOffersSection } from '../components/DesignOffersSection.jsx'
import {
  fetchCraftDesignById,
  fetchCraftDesigns,
  fetchDesignOffers,
} from '../services/consumerCatalogService.js'
import { toCraftSlug } from '../utils/craftSlug.js'
import { getEditorialCraftContextMedia } from '../utils/editorialMedia.js'
import styles from './CraftDetailPage.module.css'

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

function formatOfferPriceRange(offers) {
  const prices = offers
    .map((o) => o?.price_inr)
    .filter((p) => typeof p === 'number' && Number.isFinite(p))
  if (prices.length === 0) return ''
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  if (min === max) return `Starting at ${INR_FORMATTER.format(min)}`
  return `${INR_FORMATTER.format(min)} – ${INR_FORMATTER.format(max)}`
}

function CraftDetailSkeleton() {
  return (
    <div
      className={styles.page}
      role="status"
      aria-label="Loading craft design details"
    >
      <div className={styles.skeletonBreadcrumb} />
      <div className={styles.overviewGrid}>
        <div className={styles.skeletonMedia} />
        <div className={styles.skeletonContent}>
          <div className={styles.skeletonShort} />
          <div className={styles.skeletonTitle} />
          <div className={styles.skeletonLine} />
          <div className={styles.skeletonLine} />
          <div className={styles.skeletonBlock} />
        </div>
      </div>
      <span className="sr-only">Loading craft design details…</span>
    </div>
  )
}

function CraftDetailContent({ designId }) {
  const [design, setDesign] = useState(null)
  const [designStatus, setDesignStatus] = useState('loading')
  const [designError, setDesignError] = useState('')
  const [siblingDesigns, setSiblingDesigns] = useState([])
  const [offerOverview, setOfferOverview] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  const handleRetryDesign = useCallback(() => {
    setDesignStatus('loading')
    setDesignError('')
    setReloadCount((count) => count + 1)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [designId])

  useEffect(() => {
    const controller = new AbortController()

    fetchCraftDesignById(designId, { signal: controller.signal })
      .then((item) => {
        setDesign(item)
        setDesignStatus('ready')
      })
      .catch((error) => {
        if (error?.isAborted) return
        if (error?.status === 404 || error?.code === 'NOT_FOUND') {
          setDesign(null)
          setDesignStatus('not_found')
          return
        }
        setDesignError(
          error?.message ||
            'Unable to load this craft design right now. Please try again.',
        )
        setDesignStatus('error')
      })

    return () => controller.abort()
  }, [designId, reloadCount])

  // Fetch sibling designs within the same ODOP craft category once design details load
  useEffect(() => {
    const craftCategory = design?.craft_category
    const currentId = design?.design_id
    if (!craftCategory || !currentId) return undefined

    const controller = new AbortController()
    fetchCraftDesigns({ craft: craftCategory, signal: controller.signal })
      .then((items) => {
        setSiblingDesigns(
          items.filter((item) => item.design_id !== currentId),
        )
      })
      .catch(() => {
        // Sibling discovery fails silently without impacting the primary craft detail view
      })

    return () => controller.abort()
  }, [design?.craft_category, design?.design_id])

  // Fetch factual unfiltered seller count & price range summary for the overview header
  useEffect(() => {
    const currentId = design?.design_id
    if (!currentId) return undefined

    const controller = new AbortController()
    fetchDesignOffers(currentId, { signal: controller.signal })
      .then((result) => {
        const offers = result?.offers || []
        setOfferOverview({
          count: offers.length,
          priceSummary: formatOfferPriceRange(offers),
        })
      })
      .catch(() => {
        // Overview summary stays omitted silently if the summary fetch fails; DesignOffersSection handles errors
      })

    return () => controller.abort()
  }, [design?.design_id])

  useEffect(() => {
    const headingTitle = design?.design_title || design?.craft_name
    if (!headingTitle) return undefined
    const previousTitle = document.title
    document.title = `${headingTitle} — HeritageSetu`
    return () => {
      document.title = previousTitle
    }
  }, [design?.design_title, design?.craft_name])

  if (designStatus === 'loading') {
    return <CraftDetailSkeleton />
  }

  if (designStatus === 'not_found') {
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
          title="Craft design not found."
          description="The requested craft design could not be found in the HeritageSetu catalog."
          action={
            <Button as={Link} to="/crafts" variant="primary" size="md">
              Back to Explore Crafts
            </Button>
          }
        />
      </div>
    )
  }

  if (designStatus === 'error' || !design) {
    return (
      <div className={styles.page}>
        <ErrorState
          title="Unable to load craft design details."
          message={designError}
          onRetry={handleRetryDesign}
          action={
            <Button as={Link} to="/crafts" variant="outline" size="sm">
              Back to Explore Crafts
            </Button>
          }
        />
      </div>
    )
  }

  const craftCategory = design.craft_category || design.craft_name
  const designTitle = design.design_title || design.craft_name
  const categoryCatalogUrl = `/crafts/category/${encodeURIComponent(toCraftSlug(craftCategory))}`

  const representativeMedia = design.image_url
    ? {
        src: design.image_url,
        alt: `${designTitle}${design.district ? ` from ${design.district}` : ''}`,
        isRepresentative: false,
      }
    : {
        ...getEditorialCraftContextMedia(design, 0),
        isRepresentative: true,
      }

  return (
    <div className={styles.page}>
      {/* 4-Level Interactive Breadcrumb Navigation */}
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
            <Link to={categoryCatalogUrl} className={styles.breadcrumbLink}>
              {craftCategory}
            </Link>
          </li>
          <li aria-hidden="true" className={styles.breadcrumbSep}>
            /
          </li>
          <li className={styles.breadcrumbCurrent} aria-current="page">
            {designTitle}
          </li>
        </ol>
      </nav>

      {/* 2-Column Editorial Craft Design Overview */}
      <section
        className={styles.overviewSection}
        aria-labelledby="craft-design-heading"
      >
        <div className={styles.overviewGrid}>
          <figure className={styles.visualFigure}>
            <div className={styles.visualFrame}>
              <img
                src={representativeMedia.src}
                alt={representativeMedia.alt}
                className={styles.visualImage}
                decoding="async"
                style={
                  representativeMedia.isRepresentative &&
                  representativeMedia.objectPosition
                    ? { objectPosition: representativeMedia.objectPosition }
                    : undefined
                }
              />
              {representativeMedia.isRepresentative ? (
                <span className={styles.visualBadge}>
                  Representative craft imagery
                </span>
              ) : null}
            </div>
            <figcaption className={styles.visualCaption}>
              {representativeMedia.isRepresentative
                ? 'Representative craft imagery illustrating regional craft heritage; individual artisan offers may vary.'
                : `${designTitle} craft context visual`}
            </figcaption>
          </figure>

          <div className={styles.detailColumn}>
            <div className={styles.eyebrowRow}>
              {design.district ? (
                <span className={styles.districtEyebrow}>
                  {design.district}
                </span>
              ) : null}
              <Link to={categoryCatalogUrl} className={styles.categoryPillLink}>
                {craftCategory}
              </Link>
            </div>

            <h1 id="craft-design-heading" className={styles.designTitle}>
              {designTitle}
            </h1>

            {design.description ? (
              <p className={styles.designDescription}>{design.description}</p>
            ) : null}

            {design.cultural_story ? (
              <div className={styles.culturalBlock}>
                <h2 className={styles.subHeading}>Cultural Context</h2>
                <p className={styles.culturalStory}>
                  {design.cultural_story}
                </p>
              </div>
            ) : null}

            {design.source_references?.length > 0 ? (
              <div className={styles.sourcesBlock}>
                <h2 className={styles.subHeading}>Source References</h2>
                <ul className={styles.sourcesList}>
                  {design.source_references.map((ref) => (
                    <li key={ref.url}>
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.sourceLink}
                      >
                        <span>{ref.title}</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {offerOverview ? (
              <div className={styles.availabilitySummary}>
                <div className={styles.availabilityMetrics}>
                  <span className={styles.availabilityCount}>
                    {offerOverview.count === 0
                      ? 'Currently no artisan offers listed'
                      : `Available from ${offerOverview.count} ${offerOverview.count === 1 ? 'artisan' : 'artisans'}`}
                  </span>
                  {offerOverview.priceSummary ? (
                    <span className={styles.availabilityPrice}>
                      {offerOverview.priceSummary}
                    </span>
                  ) : null}
                </div>
                <a href="#artisan-offers" className={styles.compareJumpLink}>
                  Compare Artisan Offers ↓
                </a>
              </div>
            ) : null}

            <aside className={styles.designFirstNote}>
              <p className={styles.designFirstCopy}>
                HeritageSetu follows a design-first marketplace model: multiple
                independent approved artisans can list offers under this craft
                design, each with separate seller approval and product evidence
                statuses.
              </p>
              <Link to="/guide" className={styles.guideLink}>
                Ask the Cultural Guide about this craft →
              </Link>
            </aside>
          </div>
        </div>
      </section>

      {/* Available Artisan Offers & Comparison */}
      <DesignOffersSection designId={design.design_id} />

      {/* Sibling Designs in the Same ODOP Craft Category */}
      {siblingDesigns.length > 0 ? (
        <section
          className={styles.siblingsSection}
          aria-labelledby="sibling-designs-heading"
        >
          <div className={styles.siblingsHeader}>
            <div>
              <p className={styles.siblingsEyebrow}>Explore More Traditions</p>
              <h2 id="sibling-designs-heading" className={styles.siblingsTitle}>
                More {craftCategory} Designs
              </h2>
            </div>

            <Link to={categoryCatalogUrl} className={styles.siblingsAllLink}>
              View all in {craftCategory} →
            </Link>
          </div>

          <div className={styles.siblingsGrid}>
            {siblingDesigns.map((sibling, index) => (
              <CraftDesignCard
                key={sibling.design_id}
                design={sibling}
                index={index + 1}
                variant="grid"
                headingAs="h3"
                ctaLabel="View Details"
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}

export function CraftDetailPage() {
  const { designId } = useParams()
  return <CraftDetailContent key={designId || 'missing'} designId={designId} />
}

export default CraftDetailPage
