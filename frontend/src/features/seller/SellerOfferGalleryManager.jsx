import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  StatusBadge,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import {
  deleteOfferImage,
  reorderOfferImages,
  setOfferCoverImage,
  uploadOfferImage,
} from './sellerApi.js'
import styles from './SellerOfferGalleryManager.module.css'

export const MAX_OFFER_PHOTOS = 6
export const MAX_OFFER_PHOTO_BYTES = 5 * 1024 * 1024
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i

export function validateOfferPhotoFile(file) {
  if (!file) return 'No file selected.'
  const mimeType = (file.type || '').toLowerCase()
  const typeOk = mimeType
    ? ALLOWED_MIME_TYPES.has(mimeType)
    : ALLOWED_EXTENSIONS.test(file.name || '')

  if (!typeOk) {
    return `"${file.name || 'Selected file'}" is unsupported. Upload JPEG, PNG, or WebP images only.`
  }
  if (file.size <= 0) {
    return `"${file.name || 'Selected file'}" is empty.`
  }
  if (file.size > MAX_OFFER_PHOTO_BYTES) {
    return `"${file.name || 'Selected file'}" exceeds the 5 MB per-photo limit.`
  }
  return null
}

export function SellerOfferGalleryManager({
  mode = 'persisted',
  offerId = null,
  images = [],
  legacyImageUrl = '',
  stagedPhotos = [],
  disabled = false,
  onOfferUpdated,
  onAddStagedFiles,
  onSetStagedCover,
  onMoveStagedPhoto,
  onRemoveStagedPhoto,
}) {
  const fileInputRef = useRef(null)
  const [busyMessage, setBusyMessage] = useState('')
  const [error, setError] = useState(null)
  const [feedback, setFeedback] = useState('')
  const [failedUrls, setFailedUrls] = useState(() => ({}))

  const isStaged = mode === 'staged'
  const items = isStaged
    ? stagedPhotos.map((p, idx) => ({
        key: p.id,
        id: p.id,
        url: p.previewUrl,
        isCover: p.isCover,
        label: p.file?.name || `Photo ${idx + 1}`,
      }))
    : images.map((img, idx) => ({
        key: String(img.imageId),
        id: img.imageId,
        url: img.imageUrl,
        isCover: img.isCover,
        label: `Photo ${idx + 1}`,
      }))

  const isBusy = Boolean(busyMessage) || disabled
  const remainingSlots = Math.max(0, MAX_OFFER_PHOTOS - items.length)

  function handleOpenPicker() {
    if (isBusy || remainingSlots === 0) return
    setError(null)
    setFeedback('')
    fileInputRef.current?.click()
  }

  async function handleFilesChosen(event) {
    const chosenFiles = Array.from(event.target.files || [])
    event.target.value = ''
    if (chosenFiles.length === 0) return

    setError(null)
    setFeedback('')

    if (chosenFiles.length > remainingSlots) {
      setError({
        status: 422,
        message: `You can add up to ${remainingSlots} more photo${remainingSlots === 1 ? '' : 's'} (maximum ${MAX_OFFER_PHOTOS} photos per offer).`,
      })
      return
    }

    for (const file of chosenFiles) {
      const validationMsg = validateOfferPhotoFile(file)
      if (validationMsg) {
        setError({ status: 415, message: validationMsg })
        return
      }
    }

    if (isStaged) {
      onAddStagedFiles?.(chosenFiles)
      setFeedback(
        `${chosenFiles.length} photo${chosenFiles.length === 1 ? '' : 's'} queued. Photos upload automatically when you create the offer.`,
      )
      return
    }

    if (!offerId) return
    let latestOffer = null
    try {
      for (let i = 0; i < chosenFiles.length; i += 1) {
        setBusyMessage(
          chosenFiles.length > 1
            ? `Uploading photo ${i + 1} of ${chosenFiles.length}…`
            : 'Uploading photo…',
        )
        latestOffer = await uploadOfferImage(offerId, chosenFiles[i])
        onOfferUpdated?.(latestOffer)
      }
      setFeedback(
        `${chosenFiles.length} photo${chosenFiles.length === 1 ? '' : 's'} added to gallery.`,
      )
    } catch (err) {
      setError({
        status: err instanceof ApiError ? err.status : 0,
        message:
          err instanceof ApiError
            ? err.message
            : 'Unable to upload photo right now. Please try again.',
      })
    } finally {
      setBusyMessage('')
    }
  }

  async function handleSetCover(itemId) {
    if (isBusy) return
    setError(null)
    setFeedback('')

    if (isStaged) {
      onSetStagedCover?.(itemId)
      return
    }

    setBusyMessage('Updating cover photo…')
    try {
      const updated = await setOfferCoverImage(offerId, itemId)
      onOfferUpdated?.(updated)
      setFeedback('Cover photo updated.')
    } catch (err) {
      setError({
        status: err instanceof ApiError ? err.status : 0,
        message:
          err instanceof ApiError
            ? err.message
            : 'Unable to update cover photo.',
      })
    } finally {
      setBusyMessage('')
    }
  }

  async function handleMove(index, delta) {
    if (isBusy) return
    const targetIndex = index + delta
    if (targetIndex < 0 || targetIndex >= items.length) return

    setError(null)
    setFeedback('')

    if (isStaged) {
      onMoveStagedPhoto?.(items[index].id, delta)
      return
    }

    const reordered = [...items]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(targetIndex, 0, moved)

    setBusyMessage('Saving photo order…')
    try {
      const updated = await reorderOfferImages(
        offerId,
        reordered.map((entry) => entry.id),
      )
      onOfferUpdated?.(updated)
      setFeedback('Photo order updated.')
    } catch (err) {
      setError({
        status: err instanceof ApiError ? err.status : 0,
        message:
          err instanceof ApiError
            ? err.message
            : 'Unable to reorder photos.',
      })
    } finally {
      setBusyMessage('')
    }
  }

  async function handleRemove(itemId) {
    if (isBusy) return
    setError(null)
    setFeedback('')

    if (isStaged) {
      onRemoveStagedPhoto?.(itemId)
      return
    }

    setBusyMessage('Removing photo…')
    try {
      const updated = await deleteOfferImage(offerId, itemId)
      onOfferUpdated?.(updated)
      setFeedback('Photo removed from gallery.')
    } catch (err) {
      setError({
        status: err instanceof ApiError ? err.status : 0,
        message:
          err instanceof ApiError
            ? err.message
            : 'Unable to remove photo.',
      })
    } finally {
      setBusyMessage('')
    }
  }

  return (
    <Card as="section" accent="forest" aria-labelledby="offer-gallery-heading">
      <CardHeader
        headingId="offer-gallery-heading"
        title="Product Photo Gallery"
        subtitle={`${items.length} of ${MAX_OFFER_PHOTOS} photos · JPEG, PNG, or WebP · Max 5 MB per photo`}
        action={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleOpenPicker}
            disabled={isBusy || remainingSlots === 0}
            loading={Boolean(busyMessage)}
            loadingText={busyMessage || 'Working…'}
          >
            {remainingSlots === 0 ? 'Gallery Full (6/6)' : '+ Add Photos'}
          </Button>
        }
      />

      <CardBody>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className={styles.srOnlyInput}
          onChange={handleFilesChosen}
          aria-label="Choose product gallery photos"
        />

        {feedback ? (
          <div className={styles.feedbackBanner} role="status" aria-live="polite">
            {feedback}
          </div>
        ) : null}

        {error ? (
          <ErrorState
            compact
            title={
              error.status === 401 ? 'Session expired' : 'Photo gallery error'
            }
            message={error.message}
            action={
              error.status === 401 ? (
                <Button as={Link} to="/seller/login" variant="outline" size="sm">
                  Sign in again
                </Button>
              ) : null
            }
          />
        ) : null}

        {!isStaged && items.length === 0 && legacyImageUrl ? (
          <p className={styles.legacyNote}>
            This offer currently uses a legacy single image URL. Add photos here to
            manage a multi-photo gallery and cover selection.
          </p>
        ) : null}

        {items.length === 0 ? (
          <div className={styles.emptyGallery}>
            <p className={styles.emptyTitle}>No gallery photos added yet.</p>
            <p className={styles.emptyText}>
              Upload up to {MAX_OFFER_PHOTOS} photos of your craft piece. The cover
              photo appears on your My Products card and public listing.
            </p>
          </div>
        ) : (
          <div className={styles.galleryGrid}>
            {items.map((item, idx) => {
              const imgBroken = Boolean(failedUrls[item.url])
              return (
                <article key={item.key} className={styles.photoTile}>
                  <div className={styles.thumbFrame}>
                    {!imgBroken && item.url ? (
                      <img
                        src={item.url}
                        alt={item.label}
                        className={styles.thumbImg}
                        onError={() =>
                          setFailedUrls((prev) => ({ ...prev, [item.url]: true }))
                        }
                      />
                    ) : (
                      <div className={styles.thumbFallback}>Preview unavailable</div>
                    )}

                    {item.isCover ? (
                      <span className={styles.coverTag}>
                        <StatusBadge kind="approved" status="approved" label="Cover" />
                      </span>
                    ) : null}
                  </div>

                  <div className={styles.tileActions}>
                    <div className={styles.reorderRow}>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy || idx === 0}
                        aria-label={`Move photo ${idx + 1} left`}
                        onClick={() => handleMove(idx, -1)}
                      >
                        ←
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy || idx === items.length - 1}
                        aria-label={`Move photo ${idx + 1} right`}
                        onClick={() => handleMove(idx, 1)}
                      >
                        →
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        aria-label={`Remove photo ${idx + 1}`}
                        onClick={() => handleRemove(item.id)}
                      >
                        Remove
                      </Button>
                    </div>

                    {!item.isCover ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        fullWidth
                        disabled={isBusy}
                        aria-label={`Set photo ${idx + 1} as cover`}
                        onClick={() => handleSetCover(item.id)}
                      >
                        Set as Cover
                      </Button>
                    ) : null}
                  </div>
                </article>
              )
            })}
          </div>
        )}

        <p className={styles.honestCaption}>
          Photos help buyers inspect your craft piece; uploading photos does not
          constitute product authenticity certification.
        </p>
      </CardBody>
    </Card>
  )
}

export default SellerOfferGalleryManager
