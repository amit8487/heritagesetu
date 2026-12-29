import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  EmptyState,
  ErrorState,
  LoadingIndicator,
  ProductEvidenceBadge,
  SellerStatusBadge,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import styles from './AdminDashboard.module.css'
import {
  fetchAdminOfferDetail,
  fetchPendingOffers,
  formatInr,
} from './adminApi.js'
import { OfferReviewDetail } from './OfferReviewDetail.jsx'

const PAGE_LIMIT = 20

export function OfferReviewQueue({ onQueueChanged }) {
  const [offersData, setOffersData] = useState({
    total: 0,
    limit: PAGE_LIMIT,
    offset: 0,
    items: [],
  })
  const [offset, setOffset] = useState(0)
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [listTick, setListTick] = useState(0)

  const [selectedOfferId, setSelectedOfferId] = useState(null)
  const [detailOffer, setDetailOffer] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState(null)
  const [detailTick, setDetailTick] = useState(0)

  const [decisionBanner, setDecisionBanner] = useState('')

  const listSeqRef = useRef(0)
  const detailSeqRef = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    const seq = ++listSeqRef.current

    fetchPendingOffers({
      limit: PAGE_LIMIT,
      offset,
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted && seq === listSeqRef.current) {
          setOffersData(result)
          setListError(null)
          setListLoading(false)
          if (typeof onQueueChanged === 'function') {
            onQueueChanged(result.total)
          }
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.isAborted) return
        if (!controller.signal.aborted && seq === listSeqRef.current) {
          setListError({
            status: err instanceof ApiError ? err.status : 0,
            message:
              err instanceof ApiError
                ? err.message
                : 'Unable to load pending product offers.',
          })
          setListLoading(false)
        }
      })

    return () => controller.abort()
  }, [offset, listTick, onQueueChanged])

  useEffect(() => {
    if (selectedOfferId === null) return undefined

    const controller = new AbortController()
    const seq = ++detailSeqRef.current

    fetchAdminOfferDetail(selectedOfferId, { signal: controller.signal })
      .then((detail) => {
        if (!controller.signal.aborted && seq === detailSeqRef.current) {
          setDetailOffer(detail)
          setDetailError(null)
          setDetailLoading(false)
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.isAborted) return
        if (!controller.signal.aborted && seq === detailSeqRef.current) {
          setDetailError({
            status: err instanceof ApiError ? err.status : 0,
            message:
              err instanceof ApiError
                ? err.message
                : 'Unable to load product offer details.',
          })
          setDetailLoading(false)
        }
      })

    return () => controller.abort()
  }, [selectedOfferId, detailTick])

  const handleRefresh = useCallback(() => {
    setListLoading(true)
    setListError(null)
    setListTick((prev) => prev + 1)
  }, [])

  function handlePageChange(nextOffset) {
    setListLoading(true)
    setListError(null)
    setOffset(nextOffset)
  }

  function handleSelectOffer(offerId) {
    setDecisionBanner('')
    setDetailOffer(null)
    setDetailError(null)
    setDetailLoading(true)
    if (offerId === selectedOfferId) {
      setDetailTick((prev) => prev + 1)
    } else {
      setSelectedOfferId(offerId)
    }
  }

  function handleCloseDetail() {
    setSelectedOfferId(null)
    setDetailOffer(null)
    setDetailError(null)
    setDetailLoading(false)
  }

  function handleDecisionComplete(reviewedOffer, result) {
    setDecisionBanner(
      `Offer #${reviewedOffer.offerId} ("${reviewedOffer.title}") updated to "${result.evidence_label}".`,
    )
    handleCloseDetail()
    if (offersData.items.length === 1 && offset > 0) {
      handlePageChange(Math.max(0, offset - PAGE_LIMIT))
    } else {
      handleRefresh()
    }
  }

  const rangeStart = offersData.total === 0 ? 0 : offersData.offset + 1
  const rangeEnd = Math.min(
    offersData.offset + offersData.items.length,
    offersData.total,
  )
  const hasPrev = offersData.offset > 0
  const hasNext = offersData.offset + offersData.limit < offersData.total
  const hasDetailFocus = selectedOfferId !== null

  return (
    <div className={styles.pageStack}>
      <Card as="section" accent="gold" aria-labelledby="offer-queue-heading">
        <CardHeader
          headingAs="h1"
          headingId="offer-queue-heading"
          title={`Pending Product Evidence (${listLoading ? '…' : offersData.total})`}
          subtitle="Review synthetic craft evidence submitted on individual offers"
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRefresh}
              disabled={listLoading}
              loading={listLoading}
              loadingText="Refreshing…"
            >
              Refresh Queue
            </Button>
          }
        />
        <CardBody>
          <div className={styles.guidelineBanner} role="note">
            Demo-reviewed product evidence is an internal platform review state and must
            not be represented as government or Geographical Indication (GI)
            certification.
          </div>

          {decisionBanner ? (
            <div className={styles.successBanner} role="status" aria-live="polite">
              {decisionBanner}
            </div>
          ) : null}
        </CardBody>
      </Card>

      {listLoading ? (
        <Card as="section" aria-label="Loading pending product offers">
          <CardBody>
            <LoadingIndicator label="Loading pending product evidence queue…" />
          </CardBody>
        </Card>
      ) : listError ? (
        <ErrorState
          title={
            listError.status === 401
              ? 'Session expired'
              : 'Unable to load pending offers'
          }
          message={listError.message}
          onRetry={listError.status === 401 ? undefined : handleRefresh}
          action={
            listError.status === 401 ? (
              <Button as={Link} to="/admin/login" variant="outline" size="sm">
                Sign in again
              </Button>
            ) : null
          }
        />
      ) : offersData.items.length === 0 ? (
        <EmptyState
          title="No product offers are currently awaiting evidence review."
          description="Newly published offers and offers whose material/evidence changed will appear here."
          action={
            <Button variant="outline" size="sm" onClick={handleRefresh}>
              Refresh Queue
            </Button>
          }
        />
      ) : (
        <>
          <div className={styles.splitWorkspace}>
            <div
              className={[
                styles.queueList,
                hasDetailFocus ? styles.mobileHideList : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {offersData.items.map((item) => {
                const isSelected = item.offerId === selectedOfferId
                return (
                  <Card
                    key={item.offerId}
                    as="article"
                    accent="gold"
                    className={[
                      styles.queueCard,
                      isSelected ? styles.queueCardSelected : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <CardHeader
                      title={item.title}
                      subtitle={`Offer #${item.offerId} · Design #${item.designId} · ${item.artisanName}`}
                      action={
                        <div className={styles.headerActions}>
                          <SellerStatusBadge status={item.sellerVerificationStatus} />
                          <ProductEvidenceBadge status={item.productEvidenceStatus} />
                        </div>
                      }
                    />
                    <CardBody>
                      <p className={styles.summaryCopy}>
                        {item.material} · {formatInr(item.priceInr)} · Stock:{' '}
                        {item.stock}
                      </p>
                    </CardBody>
                    <CardFooter>
                      <Button
                        variant={isSelected ? 'secondary' : 'outline'}
                        size="sm"
                        onClick={() => handleSelectOffer(item.offerId)}
                      >
                        {isSelected ? 'Inspecting…' : 'Inspect Evidence'}
                      </Button>
                    </CardFooter>
                  </Card>
                )
              })}

              <div className={styles.paginationBar}>
                <p className={styles.rangeText} aria-live="polite">
                  Showing {rangeStart}–{rangeEnd} of {offersData.total} pending offers
                </p>
                <div className={styles.actionRow}>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!hasPrev}
                    onClick={() =>
                      handlePageChange(Math.max(0, offersData.offset - offersData.limit))
                    }
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!hasNext}
                    onClick={() =>
                      handlePageChange(offersData.offset + offersData.limit)
                    }
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>

            <div>
              <OfferReviewDetail
                key={selectedOfferId ?? 'empty'}
                offer={detailOffer}
                isLoading={detailLoading}
                error={detailError}
                onRetry={() => handleSelectOffer(selectedOfferId)}
                onClose={handleCloseDetail}
                onDecisionComplete={handleDecisionComplete}
              />
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default OfferReviewQueue
