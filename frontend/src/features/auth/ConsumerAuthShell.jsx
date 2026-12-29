import { Link } from 'react-router-dom'
import craftHeritageImg from '../../assets/consumer-craft-heritage.jpg'
import styles from './ConsumerAuthShell.module.css'

export function ConsumerAuthShell({
  title,
  subtitle,
  headingId,
  children,
}) {
  return (
    <div className={styles.page}>
      <section className={styles.splitShell} aria-labelledby={headingId}>
        <div className={styles.visualPane}>
          <img
            src={craftHeritageImg}
            alt="Folded Banarasi silk brocade with antique gold zari weave and brass spools on carved teak wood"
            className={styles.visualImage}
          />
          <div className={styles.visualOverlay}>
            <p className={styles.eyebrow}>Uttar Pradesh Craft Heritage</p>
            <h2 className={styles.visualHeading}>
              Handloom traditions, connected to their origin.
            </h2>
            <p className={styles.visualText}>
              Explore regional craft traditions, compare listings from approved
              sellers, and view documented provenance records.
            </p>
          </div>
        </div>

        <div className={styles.formPane}>
          <header className={styles.formHeader}>
            <Link className={styles.brand} to="/" aria-label="HeritageSetu home">
              <img
                src="/brand/heritagesetu-symbol.png"
                width="512"
                height="512"
                alt="HeritageSetu"
              />
            </Link>
            <h1 id={headingId} className={styles.formTitle}>
              {title}
            </h1>
            {subtitle ? <p className={styles.formSubtitle}>{subtitle}</p> : null}
          </header>

          {children}
        </div>
      </section>
    </div>
  )
}

export default ConsumerAuthShell
