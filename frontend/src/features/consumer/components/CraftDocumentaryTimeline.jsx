import { useChronicleReveal } from '../hooks/useChronicleReveal.js'
import styles from './CraftDocumentaryTimeline.module.css'

function StageMotifIcon({ iconKey, className = '' }) {
  switch (iconKey) {
    case 'material':
      return (
        <svg className={className} viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path
            d="M14 4 C18 8.5, 20.5 12.5, 20.5 16.5 C20.5 20.3, 17.6 23.2, 14 23.2 C10.4 23.2, 7.5 20.3, 7.5 16.5 C7.5 12.5, 10 8.5, 14 4 Z"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M14 10 V22.5 M14 15 L17.5 12.5 M14 18.5 L10.5 16"
            stroke="#bb9655"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      )
    case 'pattern':
      return (
        <svg className={className} viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <rect x="5" y="5" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M14 8 L19 14 L14 20 L9 14 Z" stroke="#bb9655" strokeWidth="1.4" />
          <circle cx="14" cy="14" r="1.8" fill="currentColor" />
        </svg>
      )
    case 'loom':
      return (
        <svg className={className} viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path
            d="M4 14 C9 8.5, 19 8.5, 24 14 C19 19.5, 9 19.5, 4 14 Z"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle cx="14" cy="14" r="2.6" stroke="#bb9655" strokeWidth="1.4" />
          <line x1="14" y1="4.5" x2="14" y2="8.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="14" y1="19.5" x2="14" y2="23.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      )
    default:
      return (
        <svg className={className} viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path
            d="M14 4.5 L22.5 9 V15.2 C22.5 19.9, 18.8 23.8, 14 25.2 C9.2 23.8, 5.5 19.9, 5.5 15.2 V9 L14 4.5 Z"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M10.5 14.8 L13 17.3 L18 11.8"
            stroke="#bb9655"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
  }
}

function DocumentaryStageRow({ stage, index }) {
  const [rowRef, isVisible] = useChronicleReveal({
    threshold: 0.14,
    rootMargin: '0px 0px -28px 0px',
  })

  const isReversed = index % 2 === 1

  return (
    <article
      ref={rowRef}
      className={[
        styles.stageRow,
        isReversed ? styles.stageRowReversed : '',
        isVisible ? styles.stageVisible : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className={styles.nodeCol} aria-hidden="true">
        <span className={styles.stageNode}>{stage.stageNumber}</span>
      </div>

      <figure className={styles.mediaCol}>
        <div className={styles.imageViewport}>
          <img
            src={stage.image}
            alt={stage.imageAlt}
            className={styles.stageImage}
            style={
              stage.objectPosition
                ? { objectPosition: stage.objectPosition }
                : undefined
            }
            loading="lazy"
          />
          <span className={styles.imageTag}>Representative craft imagery</span>
        </div>
      </figure>

      <div className={styles.copyCol}>
        <div className={styles.stageMetaRow}>
          <span className={styles.iconCircle} aria-hidden="true">
            <StageMotifIcon iconKey={stage.iconKey} className={styles.stageIcon} />
          </span>
          <p className={styles.stageSubtitle}>{stage.subtitle}</p>
        </div>

        <h3 className={styles.stageTitle}>{stage.title}</h3>
        <p className={styles.stageNarrative}>{stage.narrative}</p>
      </div>
    </article>
  )
}

export function CraftDocumentaryTimeline({
  craftName,
  stages,
  heritageNote,
}) {
  return (
    <section
      className={styles.documentarySection}
      aria-labelledby="documentary-journey-heading"
    >
      <header className={styles.sectionIntro}>
        <p className={styles.eyebrow}>From Source to Masterpiece</p>
        <h2 id="documentary-journey-heading" className={styles.heading}>
          How {craftName} Is Crafted
        </h2>
        <p className={styles.subcopy}>
          Follow the regional journey from raw natural materials and pattern
          drafting to workshop finishing.
        </p>
      </header>

      <div className={styles.timelineStage}>
        <div className={styles.timelineThread} aria-hidden="true" />
        <div className={styles.stageList}>
          {stages.map((stage, index) => (
            <DocumentaryStageRow
              key={stage.stageNumber}
              stage={stage}
              index={index}
            />
          ))}
        </div>
      </div>

      {heritageNote ? (
        <p className={styles.heritageNote}>{heritageNote}</p>
      ) : null}
    </section>
  )
}
