import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  ProductEvidenceBadge,
  StatusBadge,
} from '../../components/ui'
import { formatInr, formatReviewedTimestamp } from './sellerApi.js'
import styles from './SellerProductsPage.module.css'

export function SellerOfferCard({ offer, design, onEdit }) {
  const designLabel = design
    ? `${design.craftName} — ${design.district}`
    : `Design #${offer.designId}`
  const reviewedLabel = formatReviewedTimestamp(offer.reviewedAt)
  const hasProvenanceId =
    typeof offer.publicProvenanceId === 'string' &&
    offer.publicProvenanceId.length > 0

  return (
    <Card as="article" accent="forest" aria-label={offer.title}>
      <CardHeader
        title={offer.title}
        subtitle={`${designLabel} · Offer #${offer.offerId}`}
        action={<ProductEvidenceBadge status={offer.productEvidenceStatus} />}
      />

      <CardBody>
        <dl className={styles.offerMetaGrid}>
          <div className={styles.metaItem}>
            <dt className={styles.metaLabel}>Price (INR)</dt>
            <dd className={`${styles.metaValue} ${styles.priceValue}`}>
              {formatInr(offer.priceInr)}
            </dd>
          </div>

          <div className={styles.metaItem}>
            <dt className={styles.metaLabel}>Stock</dt>
            <dd className={styles.metaValue}>
              {offer.stock === 0 ? (
                <StatusBadge kind="rejected" status="rejected" label="Out of Stock" />
              ) : (
                `${offer.stock} available`
              )}
            </dd>
          </div>

          <div className={styles.metaItem}>
            <dt className={styles.metaLabel}>Material</dt>
            <dd className={styles.metaValue}>{offer.material}</dd>
          </div>

          <div className={styles.metaItem}>
            <dt className={styles.metaLabel}>Provenance ID</dt>
            <dd className={styles.metaValue}>
              {hasProvenanceId ? (
                <code className={styles.monoCode}>{offer.publicProvenanceId}</code>
              ) : (
                'Unavailable'
              )}
            </dd>
          </div>

          <div className={`${styles.metaItem} ${styles.metaItemFull}`}>
            <dt className={styles.metaLabel}>Evidence Summary</dt>
            <dd className={styles.metaValue}>{offer.evidenceSummary}</dd>
          </div>

          {reviewedLabel || offer.reviewReason ? (
            <div className={`${styles.metaItem} ${styles.metaItemFull}`}>
              <dt className={styles.metaLabel}>Review Metadata</dt>
              <dd className={styles.metaValue}>
                {[
                  reviewedLabel ? `Reviewed ${reviewedLabel}` : null,
                  offer.reviewReason || null,
                ]
                  .filter(Boolean)
                  .join(' — ')}
              </dd>
            </div>
          ) : null}
        </dl>
      </CardBody>

      <CardFooter>
        <Button variant="secondary" size="sm" onClick={() => onEdit(offer)}>
          Edit Offer
        </Button>

        {hasProvenanceId ? (
          <Link
            className={styles.provenanceLink}
            to={`/verify/${encodeURIComponent(offer.publicProvenanceId)}`}
          >
            View Provenance →
          </Link>
        ) : null}
      </CardFooter>
    </Card>
  )
}

export default SellerOfferCard
