import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  ErrorState,
  ProductEvidenceBadge,
  StatusBadge,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import {
  formatInr,
  formatReviewedTimestamp,
  updateSellerOffer,
  updateSellerOfferVisibility,
} from './sellerApi.js'
import styles from './SellerProductsPage.module.css'

export function SellerOfferCard({
  offer,
  design,
  canManageVisibility = false,
  onOfferUpdated,
}) {
  const [failedCoverUrl, setFailedCoverUrl] = useState(null)
  const [confirmDelist, setConfirmDelist] = useState(false)
  const [editingStock, setEditingStock] = useState(false)
  const [stockDraft, setStockDraft] = useState('')
  const [busyAction, setBusyAction] = useState(null) // 'visibility' | 'stock' | null
  const [actionError, setActionError] = useState('')

  const designLabel = design
    ? `${design.craftName} — ${design.district}`
    : `Design #${offer.designId}`
  const reviewedLabel = formatReviewedTimestamp(offer.reviewedAt)
  const hasProvenanceId =
    typeof offer.publicProvenanceId === 'string' &&
    offer.publicProvenanceId.length > 0

  const gallery = Array.isArray(offer.images) ? offer.images : []
  const coverEntry = gallery.find((img) => img.isCover) || gallery[0] || null
  const coverUrl = coverEntry?.imageUrl || offer.imageUrl || null
  const showCoverImage = Boolean(coverUrl) && failedCoverUrl !== coverUrl
  const photoCount = gallery.length > 0 ? gallery.length : coverUrl ? 1 : 0

  async function handleVisibilityChange(nextListed) {
    if (busyAction) return
    setActionError('')
    setBusyAction('visibility')
    try {
      const updated = await updateSellerOfferVisibility(offer.offerId, nextListed)
      setConfirmDelist(false)
      onOfferUpdated?.(
        updated,
        nextListed
          ? `Offer "${updated.title}" (#${updated.offerId}) is now listed on the public storefront.`
          : `Offer "${updated.title}" (#${updated.offerId}) has been delisted. Stock, order history, and QR provenance are preserved.`,
      )
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : 'Unable to update listing visibility right now.',
      )
    } finally {
      setBusyAction(null)
    }
  }

  async function handleQuickStockSubmit(nextStockValue) {
    if (busyAction) return
    const parsed = Number(nextStockValue)
    if (!Number.isInteger(parsed) || parsed < 0) {
      setActionError('Stock must be a whole integer of 0 or more.')
      return
    }

    setActionError('')
    setBusyAction('stock')
    try {
      const updated = await updateSellerOffer(offer.offerId, { stock: parsed })
      setEditingStock(false)
      onOfferUpdated?.(
        updated,
        parsed === 0
          ? `Offer "${updated.title}" (#${updated.offerId}) marked out of stock.`
          : `Stock for "${updated.title}" (#${updated.offerId}) updated to ${updated.stock}.`,
      )
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Unable to update stock.',
      )
    } finally {
      setBusyAction(null)
    }
  }

  return (
    <Card as="article" accent="forest" aria-label={offer.title}>
      <div className={styles.cardMediaWrap}>
        {showCoverImage ? (
          <img
            src={coverUrl}
            alt={offer.title}
            className={styles.cardThumb}
            onError={() => setFailedCoverUrl(coverUrl)}
          />
        ) : (
          <div className={styles.cardThumbFallback} aria-hidden="true">
            <span>No Cover Photo</span>
          </div>
        )}

        {photoCount > 1 ? (
          <span className={styles.photoCountBadge}>{photoCount} photos</span>
        ) : null}
      </div>

      <CardHeader
        title={offer.title}
        subtitle={`${designLabel} · Offer #${offer.offerId}`}
        action={
          <div className={styles.cardStatusStack}>
            {offer.designReviewStatus && offer.designReviewStatus !== 'approved' ? (
              <StatusBadge
                kind="seller"
                status={offer.designReviewStatus}
                label={
                  offer.designReviewStatus === 'rejected'
                    ? 'Design: Rejected'
                    : 'Design: Pending Review'
                }
              />
            ) : null}
            <StatusBadge
              kind={offer.isListed ? 'approved' : 'pending'}
              status={offer.isListed ? 'approved' : 'pending'}
              label={offer.isListed ? 'Listed' : 'Delisted'}
            />
            <ProductEvidenceBadge status={offer.productEvidenceStatus} />
          </div>
        }
      />

      <CardBody>
        {actionError ? (
          <ErrorState
            compact
            title="Inventory update failed"
            message={actionError}
          />
        ) : null}

        {confirmDelist ? (
          <div className={styles.delistConfirmBox} role="region" aria-label="Confirm delisting">
            <p className={styles.delistConfirmText}>
              Hide this offer from public buyers? Order history, stock count (
              {offer.stock}), and QR provenance remain preserved.
            </p>
            <div className={styles.inlineActionRow}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={busyAction === 'visibility'}
                loadingText="Delisting…"
                disabled={Boolean(busyAction)}
                onClick={() => handleVisibilityChange(false)}
              >
                Confirm Delist
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={Boolean(busyAction)}
                onClick={() => setConfirmDelist(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : null}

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
              <div className={styles.stockStatusRow}>
                {offer.stock === 0 ? (
                  <StatusBadge kind="rejected" status="rejected" label="Out of Stock" />
                ) : (
                  <StatusBadge
                    kind="info"
                    status="info"
                    label={`${offer.stock} in stock`}
                  />
                )}
              </div>

              {editingStock ? (
                <form
                  className={styles.inlineStockForm}
                  onSubmit={(e) => {
                    e.preventDefault()
                    handleQuickStockSubmit(stockDraft)
                  }}
                >
                  <input
                    type="number"
                    min="0"
                    step="1"
                    aria-label={`New stock quantity for ${offer.title}`}
                    className={styles.stockInput}
                    value={stockDraft}
                    onChange={(e) => setStockDraft(e.target.value)}
                    disabled={Boolean(busyAction)}
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    loading={busyAction === 'stock'}
                    loadingText="Saving…"
                    disabled={Boolean(busyAction)}
                  >
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={Boolean(busyAction)}
                    onClick={() => setEditingStock(false)}
                  >
                    Cancel
                  </Button>
                </form>
              ) : (
                <div className={styles.stockQuickActions}>
                  <button
                    type="button"
                    className={styles.inlineTextAction}
                    disabled={Boolean(busyAction)}
                    onClick={() => {
                      setActionError('')
                      setStockDraft(String(offer.stock))
                      setEditingStock(true)
                    }}
                  >
                    Adjust Stock
                  </button>
                  {offer.stock > 0 ? (
                    <button
                      type="button"
                      className={styles.inlineTextAction}
                      disabled={Boolean(busyAction)}
                      onClick={() => handleQuickStockSubmit(0)}
                    >
                      Mark Out of Stock
                    </button>
                  ) : null}
                </div>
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

          {offer.designReviewStatus === 'rejected' && offer.designReviewReason ? (
            <div className={`${styles.metaItem} ${styles.metaItemFull}`}>
              <dt className={styles.metaLabel}>Design Review Note</dt>
              <dd className={styles.metaValue}>{offer.designReviewReason}</dd>
            </div>
          ) : null}
        </dl>
      </CardBody>

      <CardFooter>
        <Button
          as={Link}
          to={`/seller/offers/${offer.offerId}/edit`}
          variant="secondary"
          size="sm"
        >
          Edit Offer
        </Button>

        {offer.isListed ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={Boolean(busyAction) || confirmDelist}
            onClick={() => {
              setActionError('')
              setConfirmDelist(true)
            }}
          >
            Delist
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={busyAction === 'visibility'}
            loadingText="Relisting…"
            disabled={!canManageVisibility || Boolean(busyAction)}
            title={
              !canManageVisibility
                ? 'Approved seller verification is required to relist offers'
                : undefined
            }
            onClick={() => handleVisibilityChange(true)}
          >
            Relist
          </Button>
        )}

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
