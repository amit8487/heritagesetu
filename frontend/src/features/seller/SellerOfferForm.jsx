import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  LoadingIndicator,
  TextField,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import { createSellerOffer, updateSellerOffer } from './sellerApi.js'
import dashStyles from './SellerDashboard.module.css'
import styles from './SellerProductsPage.module.css'

export function SellerOfferForm({
  mode,
  initialOffer = null,
  designLabel = '',
  designs = [],
  designsLoading = false,
  designsError = null,
  onRetryDesigns,
  showCloseAction = true,
  isExternalBusy = false,
  onSuccess,
  onCancel,
}) {
  const isEdit = mode === 'edit' && Boolean(initialOffer)
  const designSelectId = useId()

  const [selectedDesignId, setSelectedDesignId] = useState(() =>
    isEdit ? String(initialOffer.designId) : '',
  )
  const effectiveDesignId =
    selectedDesignId || (designs[0]?.designId ? String(designs[0].designId) : '')
  const [title, setTitle] = useState(() => (isEdit ? initialOffer.title : ''))
  const [material, setMaterial] = useState(() => (isEdit ? initialOffer.material : ''))
  const [priceInr, setPriceInr] = useState(() =>
    isEdit ? String(initialOffer.priceInr) : '',
  )
  const [stock, setStock] = useState(() => (isEdit ? String(initialOffer.stock) : '1'))
  const [baselineImageUrl] = useState(() =>
    isEdit ? initialOffer.rawImageUrl ?? initialOffer.imageUrl ?? '' : '',
  )
  const [imageUrl, setImageUrl] = useState(() => baselineImageUrl)
  const hasManagedGallery =
    isEdit && Array.isArray(initialOffer.images) && initialOffer.images.length > 0
  const [evidenceSummary, setEvidenceSummary] = useState(() =>
    isEdit ? initialOffer.evidenceSummary || '' : '',
  )

  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const formBusy = isSubmitting || isExternalBusy

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !isSubmitting) {
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSubmitting, onCancel])

  function clearFieldError(field) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }))
    }
    if (submitError) {
      setSubmitError(null)
    }
  }

  function validateForm() {
    const errors = {}
    if (!isEdit) {
      const parsedDesign = Number(effectiveDesignId)
      if (!effectiveDesignId || !Number.isInteger(parsedDesign) || parsedDesign <= 0) {
        errors.design_id = 'Select a valid craft design.'
      }
    }
    if (!title.trim()) {
      errors.title = 'Offer title is required.'
    }
    if (!material.trim()) {
      errors.material = 'Material is required.'
    }
    const parsedPrice = Number(priceInr)
    if (!priceInr.trim() || !Number.isInteger(parsedPrice) || parsedPrice < 1) {
      errors.price_inr = 'Price must be a whole integer of at least ₹1.'
    }
    const parsedStock = Number(stock)
    if (stock.trim() === '' || !Number.isInteger(parsedStock) || parsedStock < 0) {
      errors.stock = 'Stock must be a whole integer of 0 or more.'
    }
    return errors
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return

    setSubmitError(null)
    const validationErrors = validateForm()
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors)
      return
    }

    setFieldErrors({})
    setIsSubmitting(true)

    try {
      if (isEdit) {
        const patchPayload = {}
        const trimmedTitle = title.trim()
        const trimmedMaterial = material.trim()
        const parsedPrice = Number(priceInr)
        const parsedStock = Number(stock)
        const trimmedImage = imageUrl.trim()
        const trimmedEvidence = evidenceSummary.trim()

        if (trimmedTitle !== initialOffer.title) patchPayload.title = trimmedTitle
        if (trimmedMaterial !== initialOffer.material) {
          patchPayload.material = trimmedMaterial
        }
        if (parsedPrice !== initialOffer.priceInr) {
          patchPayload.price_inr = parsedPrice
        }
        if (parsedStock !== initialOffer.stock) patchPayload.stock = parsedStock
        if (!hasManagedGallery && trimmedImage !== baselineImageUrl) {
          patchPayload.image_url = trimmedImage
        }
        if (trimmedEvidence !== (initialOffer.evidenceSummary || '')) {
          patchPayload.evidence_summary = trimmedEvidence
        }

        if (Object.keys(patchPayload).length === 0) {
          setSubmitError({
            status: 0,
            message: 'No changes detected. Update at least one field before saving.',
          })
          setIsSubmitting(false)
          return
        }

        const updated = await updateSellerOffer(initialOffer.offerId, patchPayload)
        await onSuccess(updated, 'edit')
      } else {
        const createPayload = {
          design_id: Number(effectiveDesignId),
          title: title.trim(),
          material: material.trim(),
          price_inr: Number(priceInr),
          stock: Number(stock),
        }
        if (imageUrl.trim()) {
          createPayload.image_url = imageUrl.trim()
        }
        if (evidenceSummary.trim()) {
          createPayload.evidence_summary = evidenceSummary.trim()
        }

        const created = await createSellerOffer(createPayload)
        await onSuccess(created, 'create')
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors)
        }
        setSubmitError({ status: err.status, message: err.message })
      } else {
        setSubmitError({
          status: 0,
          message: 'Unable to save offer right now. Please try again.',
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card
      as="section"
      accent="gold"
      elevated
      aria-labelledby="seller-offer-form-heading"
    >
      <CardHeader
        headingId="seller-offer-form-heading"
        title={isEdit ? `Offer #${initialOffer.offerId} Details` : 'Offer Details'}
        subtitle={
          isEdit
            ? 'Update pricing, stock, material, or craft evidence details'
            : 'Publish a new craft offer under an existing ODOP craft design'
        }
        action={
          showCloseAction ? (
            <Button
              variant="outline"
              size="sm"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              Close
            </Button>
          ) : null
        }
      />

      <CardBody>
        <form className={dashStyles.formStack} onSubmit={handleSubmit} noValidate>
          {isEdit ? (
            <>
              <div className={dashStyles.warningBanner} role="note">
                Material changes to offer title, material, image URL, or evidence
                summary may reset product evidence status for administrator re-review.
                Price/stock-only updates preserve existing review status.
              </div>

              <div className={styles.readOnlyIds}>
                <span>Offer ID: #{initialOffer.offerId}</span>
                <span>
                  {designLabel
                    ? `${designLabel} (Design #${initialOffer.designId})`
                    : `Design ID: #${initialOffer.designId}`}
                </span>
                {initialOffer.publicProvenanceId ? (
                  <span>
                    Provenance ID: <code>{initialOffer.publicProvenanceId}</code>{' '}
                    <Link
                      className={styles.provenanceInlineLink}
                      to={`/verify/${encodeURIComponent(initialOffer.publicProvenanceId)}`}
                    >
                      View Provenance →
                    </Link>
                  </span>
                ) : null}
              </div>
            </>
          ) : null}

          {submitError ? (
            <ErrorState
              compact
              title={
                submitError.status === 401
                  ? 'Session expired'
                  : 'Unable to save offer'
              }
              message={submitError.message}
              action={
                submitError.status === 401 ? (
                  <Button as={Link} to="/seller/login" variant="outline" size="sm">
                    Sign in again
                  </Button>
                ) : null
              }
            />
          ) : null}

          {!isEdit ? (
            <div className={styles.selectField}>
              <label htmlFor={designSelectId} className={styles.selectLabel}>
                Craft Design *
              </label>

              {designsLoading ? (
                <LoadingIndicator inline label="Loading craft designs…" size="sm" />
              ) : designsError ? (
                <ErrorState
                  compact
                  title="Could not load craft designs"
                  message={designsError}
                  onRetry={onRetryDesigns}
                />
              ) : (
                <select
                  id={designSelectId}
                  name="design_id"
                  className={styles.selectControl}
                  value={effectiveDesignId}
                  onChange={(e) => {
                    setSelectedDesignId(e.target.value)
                    clearFieldError('design_id')
                  }}
                  disabled={isSubmitting || designs.length === 0}
                  required
                >
                  {designs.length === 0 ? (
                    <option value="">No craft designs available</option>
                  ) : (
                    designs.map((d) => (
                      <option key={d.designId} value={String(d.designId)}>
                        {d.craftName} — {d.district} (Design #{d.designId})
                      </option>
                    ))
                  )}
                </select>
              )}

              {fieldErrors.design_id ? (
                <p className={styles.fieldErrorText} role="alert">
                  {fieldErrors.design_id}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className={dashStyles.twoColGrid}>
            <TextField
              label="Offer Title"
              name="title"
              placeholder="e.g., Banarasi Katan Silk Saree"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                clearFieldError('title')
              }}
              error={fieldErrors.title}
              disabled={isSubmitting}
              required
            />

            <TextField
              label="Material"
              name="material"
              placeholder="e.g., Pure Mulberry Silk & Zari"
              value={material}
              onChange={(e) => {
                setMaterial(e.target.value)
                clearFieldError('material')
              }}
              error={fieldErrors.material}
              disabled={isSubmitting}
              required
            />

            <TextField
              label="Price (INR)"
              name="price_inr"
              type="number"
              min="1"
              step="1"
              value={priceInr}
              onChange={(e) => {
                setPriceInr(e.target.value)
                clearFieldError('price_inr')
              }}
              error={fieldErrors.price_inr}
              disabled={isSubmitting}
              required
            />

            <TextField
              label="Stock"
              name="stock"
              type="number"
              min="0"
              step="1"
              value={stock}
              onChange={(e) => {
                setStock(e.target.value)
                clearFieldError('stock')
              }}
              error={fieldErrors.stock}
              disabled={isSubmitting}
              required
            />
          </div>

          {hasManagedGallery ? (
            <p className={styles.fieldHint}>
              Primary cover image URL is synced automatically from the Product Photo
              Gallery above.
            </p>
          ) : (
            <TextField
              label="Image URL (Optional)"
              name="image_url"
              type="url"
              placeholder="https://..."
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value)
                clearFieldError('image_url')
              }}
              error={fieldErrors.image_url}
              disabled={formBusy}
            />
          )}

          <TextField
            label="Evidence Summary (Optional)"
            name="evidence_summary"
            multiline
            rows={3}
            placeholder="Describe loom method, raw material origin, or craft process notes for admin review."
            value={evidenceSummary}
            onChange={(e) => {
              setEvidenceSummary(e.target.value)
              clearFieldError('evidence_summary')
            }}
            error={fieldErrors.evidence_summary}
            disabled={isSubmitting}
          />

          <div className={dashStyles.formActions}>
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              loading={formBusy}
              loadingText={isEdit ? 'Saving Changes…' : 'Creating Offer…'}
              disabled={formBusy || (!isEdit && (designsLoading || Boolean(designsError)))}
            >
              {isEdit ? 'Save Changes' : 'Create Offer'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCancel}
              disabled={formBusy}
            >
              Cancel
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  )
}

export default SellerOfferForm
