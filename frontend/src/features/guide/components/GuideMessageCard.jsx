import { Link } from 'react-router-dom'
import {
  ProductEvidenceBadge,
  SellerStatusBadge,
  StatusBadge,
} from '../../../components/ui'
import styles from './GuideMessageCard.module.css'

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

function formatPriceInr(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 'Price unavailable'
  }
  return INR_FORMATTER.format(value)
}

/**
 * Safely parse plain-text paragraphs and bullet/numbered lists into React nodes
 * without dangerouslySetInnerHTML or external markdown libraries.
 */
function renderAnswerBlocks(answerText) {
  const blocks = String(answerText ?? '')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)

  return blocks.map((block, blockIdx) => {
    const lines = block
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    const isBulletList =
      lines.length > 0 && lines.every((line) => /^[-*•]\s+/.test(line))
    if (isBulletList) {
      return (
        <ul key={blockIdx} className={styles.answerList}>
          {lines.map((line, lineIdx) => (
            <li key={lineIdx}>{line.replace(/^[-*•]\s+/, '')}</li>
          ))}
        </ul>
      )
    }

    const isOrderedList =
      lines.length > 0 && lines.every((line) => /^\d+[.)]\s+/.test(line))
    if (isOrderedList) {
      return (
        <ol key={blockIdx} className={styles.answerList}>
          {lines.map((line, lineIdx) => (
            <li key={lineIdx}>{line.replace(/^\d+[.)]\s+/, '')}</li>
          ))}
        </ol>
      )
    }

    return (
      <p key={blockIdx} className={styles.answerParagraph}>
        {lines.join(' ')}
      </p>
    )
  })
}

export function GuideMessageCard({
  message,
  onSelectFollowup,
  isBusy = false,
}) {
  if (message.role === 'user') {
    return (
      <div className={styles.userRow}>
        <article className={styles.userCard} aria-label="Your question">
          <p className={styles.userRoleLabel}>You asked</p>
          <p className={styles.userQuestionText}>{message.text}</p>
        </article>
      </div>
    )
  }

  const showFallbackNotice =
    !message.needs_clarification && message.used_fallback

  return (
    <div className={styles.assistantRow}>
      <article className={styles.assistantCard} aria-label="Cultural Guide response">
        <div className={styles.assistantHeader}>
          <p className={styles.assistantEyebrow}>HeritageSetu Cultural Guide</p>

          {message.needs_clarification ? (
            <StatusBadge
              kind="info"
              status="info"
              label="Follow-up Clarification"
            />
          ) : showFallbackNotice ? (
            <StatusBadge
              kind="neutral"
              status="reviewed"
              label={
                message.semantic_retrieval_used
                  ? 'Retrieved Context Mode'
                  : 'Retrieved Heritage Fallback'
              }
            />
          ) : null}
        </div>

        {showFallbackNotice ? (
          <p className={styles.fallbackNotice}>
            Showing retrieved heritage context and live catalog facts while
            external AI generation or semantic retrieval is currently limited.
          </p>
        ) : null}

        <div className={styles.answerBody}>
          {renderAnswerBlocks(message.text)}
        </div>

        {/* Grounded Catalog Offers Returned by Backend SQL */}
        {message.matchedOffers?.length > 0 ? (
          <div className={styles.catalogBlock}>
            <h2 className={styles.blockHeading}>
              Related in HeritageSetu Catalog
            </h2>
            <ul className={styles.offerGrid}>
              {message.matchedOffers.map((offer) => {
                const isOutOfStock =
                  typeof offer.stock === 'number' && offer.stock <= 0

                return (
                  <li key={offer.offer_id} className={styles.offerCard}>
                    <div className={styles.offerTop}>
                      <div>
                        <p className={styles.offerCraftName}>
                          {offer.craft_name || 'Craft Listing'}
                        </p>
                        <h3 className={styles.offerTitle}>{offer.title}</h3>
                        <p className={styles.offerArtisan}>
                          Artisan: {offer.artisan_name}
                        </p>
                      </div>

                      <div className={styles.offerPriceCol}>
                        <p className={styles.offerPrice}>
                          {formatPriceInr(offer.price_inr)}
                        </p>
                        {typeof offer.stock === 'number' ? (
                          <p
                            className={
                              isOutOfStock
                                ? styles.stockOut
                                : styles.stockAvailable
                            }
                          >
                            {isOutOfStock
                              ? 'Out of stock'
                              : `${offer.stock} in stock`}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className={styles.offerBadges}>
                      <SellerStatusBadge status={offer.seller_status} />
                      <ProductEvidenceBadge
                        status={offer.product_evidence_status}
                      />
                    </div>

                    <div className={styles.offerLinks}>
                      <Link
                        to={`/offers/${offer.offer_id}`}
                        className={styles.primaryOfferLink}
                      >
                        View Offer →
                      </Link>
                      {offer.provenance_url ? (
                        <Link
                          to={offer.provenance_url}
                          className={styles.provenanceLink}
                        >
                          Inspect Provenance →
                        </Link>
                      ) : null}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null}

        {/* Cultural Source Citations */}
        {message.sources?.length > 0 ? (
          <details className={styles.sourcesBlock} open>
            <summary className={styles.sourcesSummary}>
              Sources &amp; Cultural References ({message.sources.length})
            </summary>
            <ul className={styles.sourcesList}>
              {message.sources.map((src, idx) => (
                <li key={`${src.title}-${idx}`} className={styles.sourceItem}>
                  <div className={styles.sourceTitleRow}>
                    {src.url ? (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.sourceLink}
                      >
                        <span>{src.title}</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    ) : (
                      <span className={styles.sourceTitleStatic}>
                        {src.title}
                      </span>
                    )}
                    {typeof src.score === 'number' ? (
                      <span className={styles.sourceScore}>
                        Relevance {Math.round(src.score * 100)}%
                      </span>
                    ) : null}
                  </div>
                  {src.excerpt ? (
                    <p className={styles.sourceExcerpt}>{src.excerpt}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </details>
        ) : null}

        {/* Suggested Follow-Ups (Only if Returned by Backend) */}
        {message.followups?.length > 0 ? (
          <div className={styles.followupsBlock}>
            <p className={styles.followupsLabel}>Suggested follow-up questions</p>
            <div className={styles.followupPills}>
              {message.followups.map((item) => (
                <button
                  key={item}
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelectFollowup?.(item)}
                  className={styles.followupPill}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {message.disclaimer ? (
          <p className={styles.disclaimerFooter}>{message.disclaimer}</p>
        ) : null}
      </article>
    </div>
  )
}
