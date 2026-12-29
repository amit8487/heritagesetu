import { Link } from 'react-router-dom'
import culturalAtelierImg from '../../../assets/consumer-craft-heritage.jpg'
import { Button } from '../../../components/ui'
import { useChronicleReveal } from '../hooks/useChronicleReveal.js'
import styles from './HomepageJourneysSection.module.css'

const SELLER_HIGHLIGHTS = [
  'Independent artisans & workshops welcome',
  'Manage your own offers & stock',
  'Dedicated seller portal',
]

export function HomepageJourneysSection() {
  const [guideRef, guideVisible] = useChronicleReveal({
    threshold: 0.12,
    rootMargin: '0px 0px -24px 0px',
  })
  const [sellerRef, sellerVisible] = useChronicleReveal({
    threshold: 0.12,
    rootMargin: '0px 0px -24px 0px',
  })

  return (
    <div className={styles.journeysStack}>
      {/* Cultural Guide Editorial Split */}
      <section
        ref={guideRef}
        aria-labelledby="cultural-guide-heading"
        className={[
          styles.guideSplit,
          guideVisible ? styles.sectionVisible : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className={styles.guideVisualColumn}>
          <figure className={styles.guideFigure}>
            <img
              src={culturalAtelierImg}
              alt="Handwoven terracotta zari silk and ecru cotton handloom cloth arranged beside brass thread spools and a clay dish on carved timber"
              className={styles.guideImage}
              loading="lazy"
              decoding="async"
            />
            <div className={styles.guideFeatherEdge} aria-hidden="true" />
          </figure>
        </div>

        <div className={styles.guideContentColumn}>
          <p className={styles.eyebrow}>CULTURAL CONTEXT</p>
          <h2 id="cultural-guide-heading" className={styles.guideTitle}>
            Know the Craft Before You Collect
          </h2>
          <p className={styles.guideCopy}>
            Explore Uttar Pradesh&apos;s weaving clusters, district craft
            histories, and cited cultural source records alongside real-time
            catalog offerings—so understanding regional technique and
            provenance comes before any purchase decision.
          </p>
          <div className={styles.guideActions}>
            <Button as={Link} to="/guide" variant="primary" size="md">
              Explore Cultural Guide →
            </Button>
          </div>
        </div>
      </section>

      {/* Become a Seller Parchment Inset Banner */}
      <section
        ref={sellerRef}
        aria-labelledby="become-seller-heading"
        className={[
          styles.sellerBanner,
          sellerVisible ? styles.sectionVisible : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className={styles.sellerMain}>
          <div className={styles.sellerTextGroup}>
            <p className={styles.eyebrow}>FOR INDEPENDENT ARTISANS &amp; WORKSHOPS</p>
            <h2 id="become-seller-heading" className={styles.sellerTitle}>
              Bring Your Craft to HeritageSetu
            </h2>
            <p className={styles.sellerCopy}>
              Whether you weave or craft independently from home or lead a
              regional workshop, apply to list your artisan offerings under
              traditional Uttar Pradesh craft designs and manage orders from one
              dedicated portal.
            </p>
          </div>

          <div className={styles.sellerActions}>
            <Button
              as={Link}
              to="/seller/register"
              variant="secondary"
              size="md"
              className={styles.sellerPrimaryBtn}
            >
              Become a Seller
            </Button>
            <Link to="/seller/login" className={styles.sellerSecondaryLink}>
              Seller Sign In →
            </Link>
          </div>
        </div>

        <ul className={styles.sellerHighlights}>
          {SELLER_HIGHLIGHTS.map((highlight) => (
            <li key={highlight} className={styles.sellerHighlightItem}>
              <span className={styles.highlightMark} aria-hidden="true">
                ✦
              </span>
              <span>{highlight}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
