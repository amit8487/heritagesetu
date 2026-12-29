import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui'
import { HeroCarousel } from '../components/HeroCarousel.jsx'
import { HeritageChronicleSection } from '../components/HeritageChronicleSection.jsx'
import { HomepageFaqSection } from '../components/HomepageFaqSection.jsx'
import { HomepageJourneysSection } from '../components/HomepageJourneysSection.jsx'
import styles from './HomePage.module.css'

export function HomePage() {
  const pageRef = useRef(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title =
      'HeritageSetu — Uttar Pradesh ODOP & Cultural Heritage Marketplace'
    return () => {
      document.title = previousTitle
    }
  }, [])

  // Measure classic scrollbar width safely so full-bleed bands inside
  // HeritageChronicleSection span edge-to-edge with zero horizontal overflow.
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

  return (
    <div ref={pageRef} className={styles.page}>
      {/* Section A: Accessible Editorial Hero Carousel */}
      <HeroCarousel />

      {/* Section B: 3-Act Classical UP Scroll-Unfolding Chronicles */}
      <HeritageChronicleSection />

      {/* Section C: Compact Explore Crafts Catalog Invitation */}
      <section
        className={styles.exploreInvite}
        aria-labelledby="explore-invite-heading"
      >
        <div className={styles.exploreInviteContent}>
          <p className={styles.inviteEyebrow}>Regional Craft Catalog</p>
          <h2 id="explore-invite-heading" className={styles.inviteTitle}>
            Explore Crafts Across Uttar Pradesh
          </h2>
          <p className={styles.inviteCopy}>
            Browse ODOP craft categories by district, compare artisan offers
            beneath each design, and inspect transparent provenance records.
          </p>
        </div>

        <div className={styles.inviteAction}>
          <Button as={Link} to="/crafts" variant="primary" size="md">
            Explore Crafts
          </Button>
        </div>
      </section>

      {/* Section D: Cultural Guide Editorial Split & Become a Seller Banner */}
      <HomepageJourneysSection />

      {/* Section E: Accessible FAQ Accordion */}
      <HomepageFaqSection />
    </div>
  )
}

export default HomePage
