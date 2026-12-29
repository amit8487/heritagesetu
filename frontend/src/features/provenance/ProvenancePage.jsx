import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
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
  StatusBadge,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import {
  fetchProvenanceRecord,
  formatInr,
  formatReviewedTimestamp,
  getProvenanceQrUrl,
} from './provenanceApi.js'
import styles from './ProvenancePage.module.css'

export function ProvenancePage() {
  const { publicId } = useParams()
  const trimmedId = typeof publicId === 'string' ? publicId.trim() : ''
  return <ProvenanceContent key={trimmedId || 'empty'} trimmedId={trimmedId} />
}

function ProvenanceContent({ trimmedId }) {
  const [record, setRecord] = useState(null)
  const [isLoading, setIsLoading] = useState(Boolean(trimmedId))
  const [error, setError] = useState(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const [qrFailed, setQrFailed] = useState(false)
  const [qrRetryKey, setQrRetryKey] = useState(0)
  const [copyStatus, setCopyStatus] = useState('')

  const requestSeqRef = useRef(0)

  useEffect(() => {
    if (!trimmedId) return undefined

    const controller = new AbortController()
    const seq = ++requestSeqRef.current

    fetchProvenanceRecord(trimmedId, { signal: controller.signal })
      .then((nextRecord) => {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setRecord(nextRecord)
          setError(null)
          setIsLoading(false)
          setQrFailed(false)
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.isAborted) return
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setRecord(null)
          setError({
            status: err instanceof ApiError ? err.status : 0,
            message:
              err instanceof ApiError
                ? err.message
                : 'Unable to load provenance record. Please try again.',
          })
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [trimmedId, refreshTick])

  const handleRetry = useCallback(() => {
    setRecord(null)
    setError(null)
    setIsLoading(true)
    setRefreshTick((prev) => prev + 1)
  }, [])

  async function handleCopyLink() {
    const targetId = record?.publicProvenanceId || trimmedId
    const shareUrl = targetId
      ? `${window.location.origin}/verify/${encodeURIComponent(targetId)}`
      : window.location.href
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl)
        setCopyStatus('Verification link copied to clipboard.')
        return
      }
    } catch {
      // Fall through to manual copy message
    }
    setCopyStatus('Copy from your browser address bar to share this link.')
  }

  const breadcrumb = (
    <nav className={styles.breadcrumb} aria-label="Breadcrumb">
      <Link to="/">Home</Link>
      <span aria-hidden="true">/</span>
      <Link to="/crafts">Explore Crafts</Link>
      <span aria-hidden="true">/</span>
      <span>Provenance Record</span>
    </nav>
  )

  if (!trimmedId) {
    return (
      <div className={styles.pageStack}>
        {breadcrumb}
        <EmptyState
          title="No provenance identifier provided."
          description="Scan an artisan offer QR code or select a craft listing to inspect its public provenance record."
          action={
            <Button as={Link} to="/crafts" variant="secondary" size="sm">
              Explore Crafts
            </Button>
          }
        />
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className={styles.pageStack}>
        {breadcrumb}
        <Card as="section" accent="gold" aria-label="Loading provenance record">
          <CardBody>
            <LoadingIndicator label="Loading public provenance record…" />
          </CardBody>
        </Card>
      </div>
    )
  }

  if (error?.status === 404) {
    return (
      <div className={styles.pageStack}>
        {breadcrumb}
        <EmptyState
          title="Provenance record not found."
          description={`No public provenance record matches "${trimmedId}". The identifier may be invalid or the listing is not publicly available.`}
          action={
            <Button as={Link} to="/crafts" variant="secondary" size="sm">
              Explore Crafts
            </Button>
          }
        />
      </div>
    )
  }

  if (error || !record) {
    return (
      <div className={styles.pageStack}>
        {breadcrumb}
        <ErrorState
          title="Unable to load provenance record"
          message={
            error?.message ||
            'Unable to load provenance record. Please try again.'
          }
          onRetry={handleRetry}
        />
      </div>
    )
  }

  const resolvedPublicId = record.publicProvenanceId || trimmedId
  const qrUrl = getProvenanceQrUrl(resolvedPublicId)
  const priceLabel = formatInr(record.priceInr)
  const reviewedLabel = formatReviewedTimestamp(record.reviewedAt)
  const headingTitle =
    record.title || record.craftName || 'Craft Provenance Record'

  return (
    <div className={styles.pageStack}>
      {breadcrumb}

      <Card as="section" accent="gold" aria-labelledby="provenance-dossier-heading">
        <CardBody>
          <p className={styles.eyebrow}>PUBLIC PROVENANCE RECORD</p>
          <h1 id="provenance-dossier-heading" className={styles.dossierTitle}>
            {headingTitle}
          </h1>
          <div className={styles.dossierMeta}>
            <span>
              Provenance ID:{' '}
              <code className={styles.monoId}>{resolvedPublicId}</code>
            </span>
            {record.craftName ? (
              <span>
                {record.craftName}
                {record.district ? ` · ${record.district}` : ''}
              </span>
            ) : null}
            {record.isDemo ? (
              <StatusBadge kind="info" status="info" label="Demo Provenance" />
            ) : null}
          </div>
        </CardBody>
      </Card>

      <div className={styles.mainGrid}>
        <div className={styles.leftColumn}>
          <Card
            as="section"
            accent="forest"
            aria-labelledby="verification-separation-heading"
          >
            <CardHeader
              headingId="verification-separation-heading"
              title="Verification &amp; Availability Status"
              subtitle="Separate checks for seller workshop identity and individual product evidence"
            />
            <CardBody>
              <div className={styles.statusRowList}>
                <div className={styles.statusRow}>
                  <span className={styles.statusRowLabel}>
                    Seller Account Approval Status
                  </span>
                  <SellerStatusBadge status={record.sellerStatus} />
                </div>

                <div className={styles.statusRow}>
                  <span className={styles.statusRowLabel}>
                    Product Evidence Review Status
                  </span>
                  <ProductEvidenceBadge status={record.productEvidenceStatus} />
                </div>

                {reviewedLabel ? (
                  <div className={styles.statusRow}>
                    <span className={styles.statusRowLabel}>
                      Evidence Last Reviewed
                    </span>
                    <span className={styles.detailValue}>{reviewedLabel}</span>
                  </div>
                ) : null}
              </div>

              {record.statusNotice ? (
                <div
                  className={[
                    styles.statusNoticeBox,
                    record.isPurchasable
                      ? styles.noticeAvailable
                      : styles.noticeUnavailable,
                  ].join(' ')}
                  role="status"
                >
                  {record.statusNotice}
                </div>
              ) : null}

              <div className={styles.transparencyBanner} role="note">
                <strong>Transparency &amp; Non-Certification Notice</strong>
                <ul className={styles.transparencyList}>
                  <li>
                    Seller approval and product evidence review are separate checks —
                    approving a seller account does not verify individual products.
                  </li>
                  <li>
                    A QR code or provenance page alone does not prove physical
                    authenticity.
                  </li>
                  <li>
                    Demo-reviewed product evidence is an internal platform review
                    status and is not government or Geographical Indication (GI)
                    certification.
                  </li>
                  {record.disclaimer ? <li>{record.disclaimer}</li> : null}
                </ul>
              </div>
            </CardBody>
          </Card>

          <Card as="section" accent="forest" aria-labelledby="craft-record-heading">
            <CardHeader
              headingId="craft-record-heading"
              title="Craft &amp; Product Record"
            />
            <CardBody>
              <dl className={styles.detailList}>
                <div className={styles.detailItem}>
                  <dt className={styles.detailLabel}>Craft Category</dt>
                  <dd className={styles.detailValue}>
                    {record.craftName || (
                      <span className={styles.detailMuted}>Not specified</span>
                    )}
                  </dd>
                </div>

                <div className={styles.detailItem}>
                  <dt className={styles.detailLabel}>District</dt>
                  <dd className={styles.detailValue}>
                    {record.district || (
                      <span className={styles.detailMuted}>Not specified</span>
                    )}
                  </dd>
                </div>

                <div className={styles.detailItem}>
                  <dt className={styles.detailLabel}>Material</dt>
                  <dd className={styles.detailValue}>
                    {record.material || (
                      <span className={styles.detailMuted}>Not specified</span>
                    )}
                  </dd>
                </div>

                <div className={styles.detailItem}>
                  <dt className={styles.detailLabel}>Offer Reference</dt>
                  <dd className={styles.detailValue}>
                    {record.offerId !== null ? `Offer #${record.offerId}` : '—'}
                    {priceLabel ? ` · ${priceLabel}` : ''}
                  </dd>
                </div>

                <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
                  <dt className={styles.detailLabel}>Evidence Summary</dt>
                  <dd className={styles.detailValue}>
                    {record.evidenceSummary || (
                      <span className={styles.detailMuted}>
                        No product evidence summary provided.
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            </CardBody>
            <CardFooter>
              <div className={styles.crossLinks}>
                {record.offerId !== null ? (
                  <Button
                    as={Link}
                    to={`/offers/${record.offerId}`}
                    variant="secondary"
                    size="sm"
                  >
                    View Product Offer →
                  </Button>
                ) : null}
                <Button as={Link} to="/crafts" variant="outline" size="sm">
                  Explore Crafts →
                </Button>
              </div>
            </CardFooter>
          </Card>

          <Card
            as="section"
            accent="none"
            aria-labelledby="artisan-attribution-heading"
          >
            <CardHeader
              headingId="artisan-attribution-heading"
              title="Artisan / Workshop Attribution"
              action={<SellerStatusBadge status={record.sellerStatus} />}
            />
            <CardBody>
              <dl className={styles.detailList}>
                <div className={styles.detailItem}>
                  <dt className={styles.detailLabel}>Artisan / Workshop</dt>
                  <dd className={styles.detailValue}>{record.artisanName}</dd>
                </div>

                <div className={styles.detailItem}>
                  <dt className={styles.detailLabel}>Origin District</dt>
                  <dd className={styles.detailValue}>
                    {record.district || (
                      <span className={styles.detailMuted}>Not specified</span>
                    )}
                  </dd>
                </div>
              </dl>
            </CardBody>
          </Card>
        </div>

        <aside className={styles.rightColumn} aria-label="QR verification code">
          <Card as="section" accent="gold" elevated>
            <CardHeader
              title="Scannable Provenance QR"
              subtitle="Links directly to this offer's live provenance record"
            />
            <CardBody>
              <div className={styles.qrFrame}>
                {qrUrl && !qrFailed ? (
                  <img
                    key={qrRetryKey}
                    src={qrUrl}
                    alt={`Provenance QR code for ${resolvedPublicId}`}
                    className={styles.qrImage}
                    onError={() => setQrFailed(true)}
                  />
                ) : (
                  <div className={styles.qrFallback} role="status">
                    <p>QR image is temporarily unavailable.</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setQrFailed(false)
                        setQrRetryKey((prev) => prev + 1)
                      }}
                    >
                      Retry QR Image
                    </Button>
                  </div>
                )}
              </div>

              <div className={styles.qrActions}>
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth
                  onClick={handleCopyLink}
                >
                  Copy Verification Link
                </Button>

                <p className={styles.copyStatus} aria-live="polite">
                  {copyStatus}
                </p>

                {qrUrl ? (
                  <div className={styles.qrSecondaryRow}>
                    <a
                      className={styles.qrActionLink}
                      href={qrUrl}
                      download={`heritagesetu-provenance-${resolvedPublicId}.png`}
                    >
                      Download QR PNG
                    </a>
                    <a
                      className={styles.qrActionLink}
                      href={qrUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open QR Image ↗
                    </a>
                  </div>
                ) : null}
              </div>
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  )
}

export default ProvenancePage
