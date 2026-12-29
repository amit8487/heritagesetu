import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  EmptyState,
  ErrorState,
  LoadingIndicator,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import {
  fetchCatalogDesigns,
  setOfferCoverImage,
  uploadOfferImage,
} from './sellerApi.js'
import { SellerOfferForm } from './SellerOfferForm.jsx'
import { SellerOfferGalleryManager } from './SellerOfferGalleryManager.jsx'
import { MAX_OFFER_PHOTOS } from './offerPhotoValidation.js'
import styles from './SellerOfferPage.module.css'

function SellerCreateOfferContent({ onRetry }) {
  const navigate = useNavigate()

  const [designsState, setDesignsState] = useState({
    isLoading: true,
    items: [],
    error: null,
  })
  const [stagedPhotos, setStagedPhotos] = useState([])
  const [uploadingPhotos, setUploadingPhotos] = useState(false)
  const [incompleteOffer, setIncompleteOffer] = useState(null) // { offerId, title, errorMessage }

  const activeUrlsRef = useRef([])
  useEffect(() => {
    activeUrlsRef.current = stagedPhotos.map((p) => p.previewUrl)
  }, [stagedPhotos])

  useEffect(() => {
    return () => {
      for (const url of activeUrlsRef.current) {
        URL.revokeObjectURL(url)
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    fetchCatalogDesigns({ signal: controller.signal })
      .then((items) => {
        if (!controller.signal.aborted) {
          setDesignsState({ isLoading: false, items, error: null })
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.isAborted) return
        if (!controller.signal.aborted) {
          setDesignsState({
            isLoading: false,
            items: [],
            error: {
              status: err instanceof ApiError ? err.status : 0,
              message:
                err instanceof ApiError
                  ? err.message
                  : 'Unable to load craft designs right now.',
            },
          })
        }
      })

    return () => controller.abort()
  }, [])

  function handleAddStagedFiles(files) {
    setStagedPhotos((prev) => {
      const remaining = Math.max(0, MAX_OFFER_PHOTOS - prev.length)
      const slice = files.slice(0, remaining)
      const hasCover = prev.some((p) => p.isCover)
      const nextEntries = slice.map((file, idx) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${idx}`,
        file,
        previewUrl: URL.createObjectURL(file),
        isCover: !hasCover && idx === 0,
      }))
      return [...prev, ...nextEntries]
    })
  }

  function handleSetStagedCover(id) {
    setStagedPhotos((prev) =>
      prev.map((p) => ({ ...p, isCover: p.id === id })),
    )
  }

  function handleMoveStagedPhoto(id, delta) {
    setStagedPhotos((prev) => {
      const idx = prev.findIndex((p) => p.id === id)
      const nextIdx = idx + delta
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev
      const copy = [...prev]
      const [moved] = copy.splice(idx, 1)
      copy.splice(nextIdx, 0, moved)
      return copy
    })
  }

  function handleRemoveStagedPhoto(id) {
    setStagedPhotos((prev) => {
      const removed = prev.find((p) => p.id === id)
      if (removed?.previewUrl) {
        URL.revokeObjectURL(removed.previewUrl)
      }
      const next = prev.filter((p) => p.id !== id)
      if (next.length > 0 && !next.some((p) => p.isCover)) {
        next[0] = { ...next[0], isCover: true }
      }
      return next
    })
  }

  async function handleCreateSuccess(createdOffer) {
    if (stagedPhotos.length === 0) {
      navigate('/seller/products', {
        replace: true,
        state: {
          feedback: `Offer "${createdOffer.title}" (#${createdOffer.offerId}) created with product evidence status "${createdOffer.evidenceLabel}".`,
        },
      })
      return
    }

    setUploadingPhotos(true)
    try {
      let latest = createdOffer
      let chosenCoverImageId = null

      for (const staged of stagedPhotos) {
        latest = await uploadOfferImage(createdOffer.offerId, staged.file)
        if (staged.isCover && Array.isArray(latest.images) && latest.images.length > 0) {
          chosenCoverImageId = latest.images[latest.images.length - 1].imageId
        }
      }

      if (chosenCoverImageId !== null) {
        const currentCover = latest.images?.find((img) => img.isCover)
        if (!currentCover || currentCover.imageId !== chosenCoverImageId) {
          latest = await setOfferCoverImage(createdOffer.offerId, chosenCoverImageId)
        }
      }

      navigate('/seller/products', {
        replace: true,
        state: {
          feedback: `Offer "${latest.title}" (#${latest.offerId}) created with ${latest.images?.length || stagedPhotos.length} photo${stagedPhotos.length === 1 ? '' : 's'}.`,
        },
      })
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Some photos failed to upload after your offer was created.'
      setIncompleteOffer({
        offerId: createdOffer.offerId,
        title: createdOffer.title,
        errorMessage: msg,
      })
    } finally {
      setUploadingPhotos(false)
    }
  }

  return (
    <div className={styles.pageContainer}>
      <div className={styles.backRow}>
        <Link className={styles.backLink} to="/seller/products">
          ← Back to My Products
        </Link>
      </div>

      <header className={styles.pageHeader} aria-labelledby="create-offer-heading">
        <h1 id="create-offer-heading" className={styles.pageTitle}>
          Create Offer
        </h1>
        <p className={styles.pageSubtitle}>
          Link a seller offer (pricing, stock, material, craft evidence, and up to 6
          photos) to an existing catalog craft design. Genuinely new craft designs use
          the separate Add New Product workflow.
        </p>
      </header>

      {incompleteOffer ? (
        <ErrorState
          title={`Offer #${incompleteOffer.offerId} created, but photo upload was incomplete`}
          message={`${incompleteOffer.errorMessage} Open the created offer directly to retry uploading photos without creating a duplicate listing.`}
          action={
            <>
              <Button
                as={Link}
                to={`/seller/offers/${incompleteOffer.offerId}/edit`}
                variant="secondary"
                size="sm"
              >
                Open Offer #{incompleteOffer.offerId} to Retry Photos
              </Button>
              <Button as={Link} to="/seller/products" variant="outline" size="sm">
                Back to My Products
              </Button>
            </>
          }
        />
      ) : designsState.isLoading ? (
        <Card as="section" accent="forest" aria-label="Loading craft designs">
          <CardBody>
            <LoadingIndicator label="Loading catalog craft designs…" />
          </CardBody>
        </Card>
      ) : designsState.error ? (
        <ErrorState
          title={
            designsState.error.status === 401
              ? 'Session expired'
              : 'Unable to load craft designs'
          }
          message={designsState.error.message}
          onRetry={designsState.error.status === 401 ? undefined : onRetry}
          action={
            designsState.error.status === 401 ? (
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
      ) : designsState.items.length === 0 ? (
        <EmptyState
          title="No catalog craft designs are available."
          description="Offers must link to an existing ODOP craft design before publishing."
          action={
            <Button as={Link} to="/seller/products" variant="secondary" size="sm">
              Back to My Products
            </Button>
          }
        />
      ) : (
        <>
          <SellerOfferGalleryManager
            mode="staged"
            stagedPhotos={stagedPhotos}
            disabled={uploadingPhotos}
            onAddStagedFiles={handleAddStagedFiles}
            onSetStagedCover={handleSetStagedCover}
            onMoveStagedPhoto={handleMoveStagedPhoto}
            onRemoveStagedPhoto={handleRemoveStagedPhoto}
          />

          <SellerOfferForm
            mode="create"
            designs={designsState.items}
            showCloseAction={false}
            isExternalBusy={uploadingPhotos}
            onSuccess={handleCreateSuccess}
            onCancel={() => navigate('/seller/products')}
          />
        </>
      )}
    </div>
  )
}

export function SellerCreateOfferPage() {
  const [retryKey, setRetryKey] = useState(0)

  return (
    <SellerCreateOfferContent
      key={retryKey}
      onRetry={() => setRetryKey((prev) => prev + 1)}
    />
  )
}

export default SellerCreateOfferPage
