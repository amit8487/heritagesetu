import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import heroAtelierImg from '../../../assets/hero-indian-artisan-heritage.jpg'
import { Button, EmptyState, ErrorState } from '../../../components/ui'
import { CraftDesignCard } from '../components/CraftDesignCard.jsx'
import { HeritageChronicleSection } from '../components/HeritageChronicleSection.jsx'
import { HomepageJourneysSection } from '../components/HomepageJourneysSection.jsx'
import { useRevealOnScroll } from '../hooks/useRevealOnScroll.js'
import { fetchCraftDesigns } from '../services/consumerCatalogService.js'
import styles from './HomePage.module.css'

function RevealSection({ ariaLabelledBy, className = '', children }) {
  const [sectionRef, isVisible] = useRevealOnScroll()

  return (
    <section
      ref={sectionRef}
      aria-labelledby={ariaLabelledBy}
      className={[
        styles.revealSection,
        isVisible ? styles.revealVisible : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </section>
  )
}

function CatalogSkeleton({ gridClassName }) {
  return (
    <div className={gridClassName} role="status" aria-label="Loading craft catalog">
      <div className={[styles.skeletonCard, styles.skeletonLead].join(' ')}>
        <div className={styles.skeletonMedia} />
        <div className={styles.skeletonBody}>
          <div className={styles.skeletonLineShort} />
          <div className={styles.skeletonLineTitle} />
          <div className={styles.skeletonLineText} />
          <div className={styles.skeletonLineText} />
        </div>
      </div>

      {[1, 2].map((item) => (
        <div key={item} className={styles.skeletonCard}>
          <div className={styles.skeletonMedia} />
          <div className={styles.skeletonBody}>
            <div className={styles.skeletonLineShort} />
            <div className={styles.skeletonLineTitle} />
            <div className={styles.skeletonLineText} />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading regional craft designs…</span>
    </div>
  )
}

export function HomePage() {
  const pageRef = useRef(null)
  const [designs, setDesigns] = useState([])
  const [catalogStatus, setCatalogStatus] = useState('loading')
  const [catalogError, setCatalogError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  const handleRetryCatalog = useCallback(() => {
    setCatalogStatus('loading')
    setCatalogError('')
    setReloadCount((count) => count + 1)
  }, [])

  useEffect(() => {
    const previousTitle = document.title
    document.title =
      'HeritageSetu — Uttar Pradesh ODOP & Cultural Heritage Marketplace'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    const updateScrollbarWidth = () => {
      if (!pageRef.current) return
      const sbw = Math.max(
        0,
        window.innerWidth - document.documentElement.clientWidth,
      )
      pageRef.current.style.setProperty('--hs-sbw', `${sbw}px`)
    }

    updateScrollbarWidth()
    window.addEventListener('resize', updateScrollbarWidth, { passive: true })

    let resizeObserver
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateScrollbarWidth)
      resizeObserver.observe(document.documentElement)
    }

    return () => {
      window.removeEventListener('resize', updateScrollbarWidth)
      resizeObserver?.disconnect()
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    fetchCraftDesigns({ signal: controller.signal })
      .then((items) => {
        setDesigns(items)
        setCatalogStatus('ready')
      })
      .catch((error) => {
        if (error?.isAborted) return
        setCatalogError(
          error?.message ||
            'Unable to load regional craft designs right now.',
        )
        setCatalogStatus('error')
      })

    return () => controller.abort()
  }, [reloadCount])

  const featuredDesigns = designs.slice(0, 5)
  const isSingleDesign = featuredDesigns.length === 1
  const countVariantClass =
    featuredDesigns.length === 2
      ? styles.craftsGridCount2
      : featuredDesigns.length === 3
        ? styles.craftsGridCount3
        : featuredDesigns.length === 4
          ? styles.craftsGridCount4
          : ''
  const gridClassName = [styles.craftsGrid, countVariantClass]
    .filter(Boolean)
    .join(' ')

  return (
    <div ref={pageRef} className={styles.page}>
      {/* Section A: Immersive Hero */}
      <section className={styles.hero} aria-labelledby="hero-heading">
        <img
          src={heroAtelierImg}
          alt="Traditional Uttar Pradesh handloom workshop bathed in morning sunlight, weaving crimson and antique-gold silk brocade"
          className={styles.heroImage}
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
        <div className={styles.heroScrim} aria-hidden="true" />
        <div className={styles.heroContent}>
          <p className={styles.heroEyebrow}>Uttar Pradesh Craft Heritage</p>
          <h1 id="hero-heading" className={styles.heroTitle}>
            Discover the hands behind the heritage.
          </h1>
          <p className={styles.heroLead}>
            HeritageSetu brings together living craft traditions across Uttar
            Pradesh, connecting customers directly with regional artisans and
            documented cultural histories.
          </p>
          <div className={styles.heroActions}>
            <Button as={Link} to="/crafts" variant="primary" size="md">
              Explore Crafts
            </Button>
            <Button
              as={Link}
              to="/guide"
              variant="outline"
              size="md"
              className={styles.heroSecondaryCta}
            >
              Discover Cultural Heritage
            </Button>
          </div>
        </div>
      </section>

      {/* Section B: Explore Crafts */}
      <RevealSection ariaLabelledBy="explore-crafts-heading">
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Regional Catalog</p>
            <h2 id="explore-crafts-heading" className={styles.sectionTitle}>
              Explore Crafts
            </h2>
            <p className={styles.sectionSub}>
              Browse Uttar Pradesh ODOP craft traditions across districts and
              inspect artisan offerings beneath each specific design.
            </p>
          </div>

          <Link to="/crafts" className={styles.catalogAllLink}>
            View full catalog →
          </Link>
        </div>

        {catalogStatus === 'loading' ? (
          <CatalogSkeleton gridClassName={styles.craftsGrid} />
        ) : catalogStatus === 'error' ? (
          <ErrorState
            title="Unable to load crafts. Please try again."
            message={catalogError}
            onRetry={handleRetryCatalog}
          />
        ) : featuredDesigns.length === 0 ? (
          <EmptyState
            title="No crafts are available right now."
            description="Explore craft histories in our Cultural Guide or visit the catalog page."
            action={
              <div className={styles.emptyActionRow}>
                <Button as={Link} to="/guide" variant="primary" size="sm">
                  Open Cultural Guide
                </Button>
                <Button as={Link} to="/crafts" variant="outline" size="sm">
                  View full catalog
                </Button>
              </div>
            }
          />
        ) : isSingleDesign ? (
          <div className={styles.singleCraftShowcase}>
            <CraftDesignCard
              design={featuredDesigns[0]}
              index={0}
              variant="lead"
              headingAs="h3"
              ctaLabel="View Details"
            />
            <aside className={styles.singleCraftNote}>
              <span className={styles.singleCraftNoteLabel}>
                More UP Crafts Coming to the Catalog
              </span>
              <span className={styles.singleCraftNoteCopy}>
                Additional regional crafts are curated continuously.
              </span>
              <Link to="/guide" className={styles.singleCraftNoteLink}>
                Explore regional craft histories →
              </Link>
            </aside>
          </div>
        ) : (
          <div className={gridClassName}>
            {featuredDesigns.map((design, index) => (
              <CraftDesignCard
                key={design.design_id}
                design={design}
                index={index}
                variant={
                  index === 0 && featuredDesigns.length !== 2 ? 'lead' : 'grid'
                }
                headingAs="h3"
                ctaLabel="View Details"
              />
            ))}
          </div>
        )}
      </RevealSection>

      {/* Sections C / Chronicle: 3-Act Classical UP Heritage Journey */}
      <HeritageChronicleSection />

      {/* Section D: Cultural Guide Editorial Split & Become a Seller Banner */}
      <HomepageJourneysSection />
    </div>
  )
}

export default HomePage
