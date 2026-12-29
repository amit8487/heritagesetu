import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  EmptyState,
  ErrorState,
  LoadingIndicator,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import { fetchCatalogDesigns, fetchSellerOfferById } from './sellerApi.js'
import { SellerOfferForm } from './SellerOfferForm.jsx'
import { SellerOfferGalleryManager } from './SellerOfferGalleryManager.jsx'
import styles from './SellerOfferPage.module.css'

function SellerEditOfferContent({ offerId, onRetry }) {
  const navigate = useNavigate()

  const [offerState, setOfferState] = useState({
    isLoading: true,
    offer: null,
    error: null,
  })
  const [designs, setDesigns] = useState([])

  useEffect(() => {
    const controller = new AbortController()

    fetchSellerOfferById(offerId, { signal: controller.signal })
      .then((offer) => {
        if (!controller.signal.aborted) {
          setOfferState({ isLoading: false, offer, error: null })
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.isAborted) return
        if (!controller.signal.aborted) {
          setOfferState({
            isLoading: false,
            offer: null,
            error: {
              status: err instanceof ApiError ? err.status : 0,
              message:
                err instanceof ApiError
                  ? err.message
                  : 'Unable to load this offer right now.',
            },
          })
        }
      })

    fetchCatalogDesigns({ signal: controller.signal })
      .then((list) => {
        if (!controller.signal.aborted) {
          setDesigns(list)
        }
      })
      .catch(() => {
        // Non-blocking: falls back cleanly to Design #<id>
      })

    return () => controller.abort()
  }, [offerId])

  function handleEditSuccess(updatedOffer) {
    navigate('/seller/products', {
      replace: true,
      state: {
        feedback: `Offer "${updatedOffer.title}" (#${updatedOffer.offerId}) updated. Product evidence status: "${updatedOffer.evidenceLabel}".`,
      },
    })
  }

  const matchedDesign = offerState.offer
    ? designs.find((d) => d.designId === offerState.offer.designId)
    : null
  const designLabel = matchedDesign
    ? `${matchedDesign.craftName} — ${matchedDesign.district}`
    : ''

  return (
    <div className={styles.pageContainer}>
      <div className={styles.backRow}>
        <Link className={styles.backLink} to="/seller/products">
          ← Back to My Products
        </Link>
      </div>

      <header className={styles.pageHeader} aria-labelledby="edit-offer-heading">
        <h1 id="edit-offer-heading" className={styles.pageTitle}>
          {offerState.offer
            ? `Edit Offer #${offerState.offer.offerId}`
            : 'Edit Offer'}
        </h1>
        <p className={styles.pageSubtitle}>
          {offerState.offer
            ? offerState.offer.title
            : 'Modify pricing, stock, material, or product evidence details.'}
        </p>
      </header>

      {offerState.isLoading ? (
        <Card as="section" accent="forest" aria-label="Loading offer details">
          <CardBody>
            <LoadingIndicator label="Loading offer details…" />
          </CardBody>
        </Card>
      ) : offerState.error?.status === 404 ? (
        <EmptyState
          title="Offer not found or you do not have access to edit it."
          description="Check the offer identifier or return to My Products to select an offer from your workshop."
          action={
            <Button as={Link} to="/seller/products" variant="secondary" size="sm">
              Back to My Products
            </Button>
          }
        />
      ) : offerState.error ? (
        <ErrorState
          title={
            offerState.error.status === 401
              ? 'Session expired'
              : 'Unable to load offer'
          }
          message={offerState.error.message}
          onRetry={offerState.error.status === 401 ? undefined : onRetry}
          action={
            offerState.error.status === 401 ? (
              <Button as={Link} to="/seller/login" variant="outline" size="sm">
                Sign in again
              </Button>
            ) : (
              <Button as={Link} to="/seller/products" variant="outline" size="sm">
                Back to My Products
              </Button>
            )
          }
        />
      ) : (
        <>
          <SellerOfferGalleryManager
            mode="persisted"
            offerId={offerState.offer.offerId}
            images={offerState.offer.images}
            legacyImageUrl={offerState.offer.imageUrl}
            onOfferUpdated={(updated) =>
              setOfferState((prev) => ({ ...prev, offer: updated }))
            }
          />

          <SellerOfferForm
            key={offerState.offer.offerId}
            mode="edit"
            initialOffer={offerState.offer}
            designLabel={designLabel}
            showCloseAction={false}
            onSuccess={handleEditSuccess}
            onCancel={() => navigate('/seller/products')}
          />
        </>
      )}
    </div>
  )
}

export function SellerEditOfferPage() {
  const { offerId } = useParams()
  const [retryKey, setRetryKey] = useState(0)

  return (
    <SellerEditOfferContent
      key={`${offerId || 'missing'}-${retryKey}`}
      offerId={offerId}
      onRetry={() => setRetryKey((prev) => prev + 1)}
    />
  )
}

export default SellerEditOfferPage
