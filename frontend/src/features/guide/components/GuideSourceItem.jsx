import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import styles from './GuideSourceItem.module.css'

function isSafeInternalRoute(url) {
  return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')
}

function isSafeExternalUrl(url) {
  if (typeof url !== 'string') return false
  return url.startsWith('https://') || url.startsWith('http://')
}

function formatScorePercent(score) {
  if (typeof score !== 'number' || !Number.isFinite(score)) return null
  const clamped = Math.max(0, Math.min(1, score))
  return `${Math.round(clamped * 100)}%`
}

export function GuideSourceItem({ source }) {
  const panelId = useId()
  const [isExpanded, setIsExpanded] = useState(false)

  const scorePercent = formatScorePercent(source.score)
  const hasExcerpt = Boolean(source.excerpt && source.excerpt.trim())
  const hasMetadata = Boolean(source.craft || source.district)
  const showInternalLink = isSafeInternalRoute(source.url)
  const showExternalLink = !showInternalLink && isSafeExternalUrl(source.url)

  return (
    <li className={styles.sourceItem}>
      <div className={styles.headerRow}>
        <div className={styles.titleBlock}>
          {showInternalLink ? (
            <Link to={source.url} className={styles.sourceLink}>
              <span>{source.title}</span>
              <span aria-hidden="true">→</span>
            </Link>
          ) : showExternalLink ? (
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.sourceLink}
            >
              <span>{source.title}</span>
              <span aria-hidden="true">↗</span>
            </a>
          ) : (
            <span className={styles.sourceTitleStatic}>{source.title}</span>
          )}

          {hasMetadata || scorePercent ? (
            <div className={styles.metaChips}>
              {source.craft ? (
                <span className={styles.metaChip}>{source.craft}</span>
              ) : null}
              {source.district ? (
                <span className={styles.metaChip}>{source.district}</span>
              ) : null}
              {scorePercent ? (
                <span
                  className={styles.scoreBadge}
                  title="Retrieval ranking signal for search ordering — not product authenticity confidence."
                  aria-label={`Retrieval rank ${scorePercent} (retrieval ranking signal, not authenticity confidence)`}
                >
                  Retrieval rank {scorePercent}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {hasExcerpt ? (
        <>
          <p className={styles.excerptPreview} hidden={isExpanded}>
            {source.excerpt}
          </p>

          <div
            id={panelId}
            className={styles.excerptExpandedPanel}
            role="region"
            aria-label={`Full excerpt from ${source.title}`}
            hidden={!isExpanded}
          >
            <p className={styles.excerptFull}>{source.excerpt}</p>
            {scorePercent ? (
              <p className={styles.scoreClarification}>
                Retrieval rank ({scorePercent}) reflects source relevance
                ordering, not product authenticity confidence.
              </p>
            ) : null}
          </div>

          <div className={styles.toggleRow}>
            <button
              type="button"
              className={styles.toggleButton}
              aria-expanded={isExpanded}
              aria-controls={panelId}
              onClick={() => setIsExpanded((prev) => !prev)}
            >
              <span>{isExpanded ? 'Hide excerpt' : 'Show excerpt'}</span>
              <span aria-hidden="true">{isExpanded ? '▴' : '▾'}</span>
            </button>
          </div>
        </>
      ) : null}
    </li>
  )
}

export default GuideSourceItem
