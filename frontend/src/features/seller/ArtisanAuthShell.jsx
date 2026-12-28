import { Link } from 'react-router-dom'
import artisanLoomImg from '../../assets/seller-artisan-loom.jpg'
import brandMark from '../../assets/heritagesetu-mark.svg'
import styles from './ArtisanAuthShell.module.css'

export function ArtisanAuthShell({
  title,
  subtitle,
  headingId,
  children,
}) {
  return (
    <div className={styles.shell}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className={styles.header}>
        <div className={styles.accentBar} aria-hidden="true" />
        <div className={styles.headerInner}>
          <Link className={styles.brand} to="/seller/login">
            <img src={brandMark} width="26" height="26" alt="" />
            <span>HeritageSetu</span>
            <span className={styles.portalTag}>Seller Portal</span>
          </Link>

          <Link className={styles.marketplaceLink} to="/">
            ← Back to Home
          </Link>
        </div>
      </header>

      <main id="main-content" className={styles.main} tabIndex={-1}>
        <section className={styles.splitShell} aria-labelledby={headingId}>
          <div className={styles.visualPane}>
            <img
              src={artisanLoomImg}
              alt="Wooden handloom shuttle and antique gold zari threads woven across forest-green silk warp"
              className={styles.visualImage}
            />
            <div className={styles.visualOverlay}>
              <p className={styles.eyebrow}>Seller Portal</p>
              <h2 className={styles.visualHeading}>
                Showcase your craft on HeritageSetu.
              </h2>
              <p className={styles.visualText}>
                Present your craft details, manage product listings, and track
                customer orders in one place.
              </p>
            </div>
          </div>

          <div className={styles.formPane}>
            <header className={styles.formHeader}>
              <h1 id={headingId} className={styles.formTitle}>
                {title}
              </h1>
              {subtitle ? <p className={styles.formSubtitle}>{subtitle}</p> : null}
            </header>

            {children}
          </div>
        </section>
      </main>
    </div>
  )
}

export default ArtisanAuthShell
