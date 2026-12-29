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
  SellerStatusBadge,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import styles from './AdminDashboard.module.css'
import { fetchAdminSellerDetail, fetchPendingSellers } from './adminApi.js'
import { SellerReviewDetail } from './SellerReviewDetail.jsx'

export function SellerReviewQueue({ onQueueChanged }) {
  const [sellers, setSellers] = useState([])
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [listTick, setListTick] = useState(0)

  const [selectedId, setSelectedId] = useState(null)
  const [detailSeller, setDetailSeller] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState(null)
  const [detailTick, setDetailTick] = useState(0)

  const [decisionBanner, setDecisionBanner] = useState('')

  const listSeqRef = useRef(0)
  const detailSeqRef = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    const seq = ++listSeqRef.current

    fetchPendingSellers({ signal: controller.signal })
      .then((list) => {
        if (!controller.signal.aborted && seq === listSeqRef.current) {
          setSellers(list)
          setListError(null)
          setListLoading(false)
          if (typeof onQueueChanged === 'function') {
            onQueueChanged(list.length)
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
                : 'Unable to load pending seller applications.',
          })
          setListLoading(false)
        }
      })

    return () => controller.abort()
  }, [listTick, onQueueChanged])

  useEffect(() => {
    if (!selectedId) return undefined

    const controller = new AbortController()
    const seq = ++detailSeqRef.current

    fetchAdminSellerDetail(selectedId, { signal: controller.signal })
      .then((detail) => {
        if (!controller.signal.aborted && seq === detailSeqRef.current) {
          setDetailSeller(detail)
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
                : 'Unable to load seller application details.',
          })
          setDetailLoading(false)
        }
      })

    return () => controller.abort()
  }, [selectedId, detailTick])

  const handleRefresh = useCallback(() => {
    setListLoading(true)
    setListError(null)
    setListTick((prev) => prev + 1)
  }, [])

  function handleSelectSeller(publicId) {
    setDecisionBanner('')
    setDetailSeller(null)
    setDetailError(null)
    setDetailLoading(true)
    if (publicId === selectedId) {
      setDetailTick((prev) => prev + 1)
    } else {
      setSelectedId(publicId)
    }
  }

  function handleCloseDetail() {
    setSelectedId(null)
    setDetailSeller(null)
    setDetailError(null)
    setDetailLoading(false)
  }

  function handleDecisionComplete(reviewedSeller, result) {
    setDecisionBanner(
      `Seller "${reviewedSeller.name}" updated to "${result.verification_status}".`,
    )
    handleCloseDetail()
    handleRefresh()
  }

  const hasDetailFocus = Boolean(selectedId)

  return (
    <div className={styles.pageStack}>
      <Card as="section" accent="forest" aria-labelledby="seller-queue-heading">
        <CardHeader
          headingAs="h1"
          headingId="seller-queue-heading"
          title={`Pending Sellers (${listLoading ? '…' : sellers.length})`}
          subtitle="Verify artisan workshop identities and credentials independently of product evidence"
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
            Approving a seller enables their account to publish offers. Individual
            product offers still start as <strong>pending</strong> and require
            separate review in the Offer Evidence Queue.
          </div>

          {decisionBanner ? (
            <div className={styles.successBanner} role="status" aria-live="polite">
              {decisionBanner}
            </div>
          ) : null}
        </CardBody>
      </Card>

      {listLoading ? (
        <Card as="section" aria-label="Loading pending sellers">
          <CardBody>
            <LoadingIndicator label="Loading pending seller applications…" />
          </CardBody>
        </Card>
      ) : listError ? (
        <ErrorState
          title={
            listError.status === 401
              ? 'Session expired'
              : 'Unable to load pending sellers'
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
      ) : sellers.length === 0 ? (
        <EmptyState
          title="No seller applications are currently awaiting review."
          description="New artisan registrations and sellers who updated material credentials will appear here."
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
            {sellers.map((seller) => {
              const isSelected = seller.publicId === selectedId
              return (
                <Card
                  key={seller.publicId}
                  as="article"
                  accent="forest"
                  className={[
                    styles.queueCard,
                    isSelected ? styles.queueCardSelected : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <CardHeader
                    title={seller.name}
                    subtitle={`${seller.craft} · ${seller.district}`}
                    action={<SellerStatusBadge status={seller.verificationStatus} />}
                  />
                  <CardBody>
                    <p className={styles.summaryCopy}>
                      {seller.credentialSummary || 'No credential summary provided.'}
                    </p>
                  </CardBody>
                  <CardFooter>
                    <Button
                      variant={isSelected ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={() => handleSelectSeller(seller.publicId)}
                    >
                      {isSelected ? 'Inspecting…' : 'Review Application'}
                    </Button>
                  </CardFooter>
                </Card>
              )
            })}
          </div>

          <div>
            <SellerReviewDetail
              key={selectedId || 'empty'}
              seller={detailSeller}
              isLoading={detailLoading}
              error={detailError}
              onRetry={() => handleSelectSeller(selectedId)}
              onClose={handleCloseDetail}
              onDecisionComplete={handleDecisionComplete}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default SellerReviewQueue
