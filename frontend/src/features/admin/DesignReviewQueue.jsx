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
  StatusBadge,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import styles from './AdminDashboard.module.css'
import { DesignReviewDetail } from './DesignReviewDetail.jsx'
import { fetchAdminDesignDetail, fetchPendingDesigns } from './adminApi.js'

const PAGE_LIMIT = 20

export function DesignReviewQueue({ onCountChange }) {
  const [designsData, setDesignsData] = useState({
    total: 0,
    limit: PAGE_LIMIT,
    offset: 0,
    items: [],
  })
  const [offset, setOffset] = useState(0)
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const [selectedDesignId, setSelectedDesignId] = useState(null)
  const [detailDesign, setDetailDesign] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState(null)
  const [actionBanner, setActionBanner] = useState('')

  const listSeqRef = useRef(0)
  const detailSeqRef = useRef(0)
  const detailAbortRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    const seq = ++listSeqRef.current

    fetchPendingDesigns({
      limit: PAGE_LIMIT,
      offset,
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted && seq === listSeqRef.current) {
          setDesignsData(result)
          setListError(null)
          setListLoading(false)
          onCountChange?.(result.total)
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
                : 'Unable to load pending craft designs queue.',
          })
          setListLoading(false)
        }
      })

    return () => controller.abort()
  }, [offset, refreshTick, onCountChange])

  useEffect(() => {
    return () => detailAbortRef.current?.abort()
  }, [])

  const handleRefresh = useCallback(() => {
    setListLoading(true)
    setListError(null)
    setRefreshTick((prev) => prev + 1)
  }, [])

  function handleSelectDesign(designId) {
    detailAbortRef.current?.abort()
    const controller = new AbortController()
    detailAbortRef.current = controller
    const seq = ++detailSeqRef.current

    setSelectedDesignId(designId)
    setDetailLoading(true)
    setDetailError(null)
    setActionBanner('')

    fetchAdminDesignDetail(designId, { signal: controller.signal })
      .then((detail) => {
        if (!controller.signal.aborted && seq === detailSeqRef.current) {
          setDetailDesign(detail)
          setDetailError(null)
          setDetailLoading(false)
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.isAborted) return
        if (!controller.signal.aborted && seq === detailSeqRef.current) {
          setDetailDesign(null)
          setDetailError({
            status: err instanceof ApiError ? err.status : 0,
            message:
              err instanceof ApiError
                ? err.message
                : 'Unable to load craft design details.',
          })
          setDetailLoading(false)
        }
      })
  }

  function handleCloseDetail() {
    detailAbortRef.current?.abort()
    setSelectedDesignId(null)
    setDetailDesign(null)
    setDetailError(null)
    setDetailLoading(false)
  }

  function handleDecisionComplete(design, result) {
    const decisionStatus = result.review_status || 'updated'
    setActionBanner(
      `Design "${design.designName}" (#${design.designId}) marked ${decisionStatus}.`,
    )
    handleCloseDetail()
    if (designsData.items.length === 1 && offset > 0) {
      setOffset((prev) => Math.max(0, prev - PAGE_LIMIT))
    } else {
      handleRefresh()
    }
  }

  const hasDetailFocus = Boolean(selectedDesignId)
  const rangeStart = designsData.total === 0 ? 0 : designsData.offset + 1
  const rangeEnd = Math.min(
    designsData.offset + designsData.items.length,
    designsData.total,
  )
  const hasPrev = designsData.offset > 0
  const hasNext = designsData.offset + designsData.limit < designsData.total

  return (
    <div className={styles.pageStack}>
      <Card as="section" accent="gold" aria-labelledby="design-queue-heading">
        <CardHeader
          headingId="design-queue-heading"
          title="Pending Craft Designs Queue"
          subtitle="Seller-proposed designs awaiting catalog approval (independent of product evidence review)"
          action={
            <div className={styles.headerActions}>
              <StatusBadge
                kind="seller"
                status="pending"
                label={`Pending Designs (${designsData.total})`}
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={handleRefresh}
                disabled={listLoading}
                loading={listLoading}
                loadingText="Refreshing…"
              >
                Refresh Designs
              </Button>
            </div>
          }
        />
        <CardBody>
          <div className={styles.guidelineBanner} role="note">
            Approving a design makes it eligible for the public craft catalog. The
            submitting seller&apos;s offer still requires separate verification in the{' '}
            <strong>Offer Evidence Queue</strong>.
          </div>
          {actionBanner ? (
            <div className={styles.successBanner} role="status" aria-live="polite">
              {actionBanner}
            </div>
          ) : null}
        </CardBody>
      </Card>

      {listLoading ? (
        <Card as="section" aria-label="Loading pending designs">
          <CardBody>
            <LoadingIndicator label="Loading pending seller-submitted designs…" />
          </CardBody>
        </Card>
      ) : listError ? (
        <ErrorState
          title={
            listError.status === 401
              ? 'Session expired'
              : 'Unable to load pending designs'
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
      ) : designsData.items.length === 0 ? (
        <EmptyState
          title="No seller-submitted craft designs are currently awaiting review."
          description="When an approved artisan proposes a genuinely new craft design via Add New Product, it will appear here."
          action={
            <Button variant="outline" size="sm" onClick={handleRefresh}>
              Refresh Queue
            </Button>
          }
        />
      ) : (
        <div className={styles.splitWorkspace}>
          <div
            className={[
              styles.queueList,
              hasDetailFocus ? styles.mobileHideList : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {designsData.items.map((item) => {
              const isSelected = item.designId === selectedDesignId
              return (
                <Card
                  key={item.designId}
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
                    title={item.designName}
                    subtitle={`Design #${item.designId} · ${item.craftName} · ${item.district}`}
                    action={
                      <StatusBadge
                        kind="seller"
                        status={item.reviewStatus}
                        label="Pending"
                      />
                    }
                  />
                  <CardBody>
                    <p className={styles.summaryCopy}>
                      Submitted by {item.artisanName} · {item.description}
                    </p>
                  </CardBody>
                  <CardFooter>
                    <Button
                      variant={isSelected ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={() => handleSelectDesign(item.designId)}
                    >
                      {isSelected ? 'Inspecting…' : 'Review Design'}
                    </Button>
                  </CardFooter>
                </Card>
              )
            })}

            <div className={styles.paginationBar}>
              <p className={styles.rangeText} aria-live="polite">
                Showing {rangeStart}–{rangeEnd} of {designsData.total} pending designs
              </p>
              <div className={styles.actionRow}>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!hasPrev}
                  onClick={() =>
                    setOffset(Math.max(0, designsData.offset - designsData.limit))
                  }
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!hasNext}
                  onClick={() => setOffset(designsData.offset + designsData.limit)}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>

          <div>
            <DesignReviewDetail
              key={selectedDesignId ?? 'empty'}
              design={detailDesign}
              isLoading={detailLoading}
              error={detailError}
              onRetry={() => handleSelectDesign(selectedDesignId)}
              onClose={handleCloseDetail}
              onDecisionComplete={handleDecisionComplete}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default DesignReviewQueue
