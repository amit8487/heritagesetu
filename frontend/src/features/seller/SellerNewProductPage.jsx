import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ErrorState,
  LoadingIndicator,
  TextField,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import dashStyles from './SellerDashboard.module.css'
import styles from './SellerNewProductPage.module.css'
import { SellerOfferGalleryManager } from './SellerOfferGalleryManager.jsx'
import { MAX_OFFER_PHOTOS } from './offerPhotoValidation.js'
import {
  fetchCatalogDesigns,
  setOfferCoverImage,
  submitNewSellerProduct,
  uploadOfferImage,
} from './sellerApi.js'

function normalizeMatchText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

function SellerNewProductContent({ onRetry }) {
  const navigate = useNavigate()
  const craftSelectId = useId()
  const districtSelectId = useId()

  const [designsState, setDesignsState] = useState({
    isLoading: true,
    items: [],
    error: null,
  })

  const [designName, setDesignName] = useState('')
  const [selectedCraft, setSelectedCraft] = useState('')
  const [selectedDistrict, setSelectedDistrict] = useState('')
  const [description, setDescription] = useState('')
  const [offerTitle, setOfferTitle] = useState('')
  const [material, setMaterial] = useState('')
  const [priceInr, setPriceInr] = useState('')
  const [stock, setStock] = useState('1')
  const [evidenceSummary, setEvidenceSummary] = useState('')

  const [stagedPhotos, setStagedPhotos] = useState([])
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [incompleteOffer, setIncompleteOffer] = useState(null)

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
                  : 'Unable to load catalog categories and districts.',
            },
          })
        }
      })

    return () => controller.abort()
  }, [])

  const craftCategories = useMemo(() => {
    const unique = new Set()
    for (const d of designsState.items) {
      if (d.craftName) unique.add(d.craftName)
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b))
  }, [designsState.items])

  const districts = useMemo(() => {
    const unique = new Set()
    for (const d of designsState.items) {
      if (d.district) unique.add(d.district)
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b))
  }, [designsState.items])

  const effectiveCraft = selectedCraft || craftCategories[0] || ''
  const effectiveDistrict = selectedDistrict || districts[0] || ''

  const nearDuplicateDesign = useMemo(() => {
    const target = normalizeMatchText(designName)
    if (target.length < 3) return null
    return (
      designsState.items.find((d) => {
        const candidate = normalizeMatchText(d.title || d.craftName)
        return (
          candidate === target &&
          (!effectiveDistrict ||
            normalizeMatchText(d.district) === normalizeMatchText(effectiveDistrict))
        )
      }) || null
    )
  }, [designName, designsState.items, effectiveDistrict])

  function clearFieldError(field) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }))
    }
    if (submitError) {
      setSubmitError(null)
    }
  }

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
    setStagedPhotos((prev) => prev.map((p) => ({ ...p, isCover: p.id === id })))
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

  function validateForm() {
    const errors = {}
    if (designName.trim().length < 3) {
      errors.design_name = 'Design name must be at least 3 characters.'
    }
    if (!effectiveCraft) {
      errors.craft_name = 'Select an existing ODOP craft category.'
    }
    if (!effectiveDistrict) {
      errors.district = 'Select a valid catalog district.'
    }
    if (description.trim().length < 15) {
      errors.description = 'Provide a craft description of at least 15 characters.'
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
      const payload = {
        design_name: designName.trim(),
        craft_name: effectiveCraft,
        district: effectiveDistrict,
        description: description.trim(),
        material: material.trim(),
        price_inr: Number(priceInr),
        stock: Number(stock),
      }
      if (offerTitle.trim()) {
        payload.offer_title = offerTitle.trim()
      }
      if (evidenceSummary.trim()) {
        payload.evidence_summary = evidenceSummary.trim()
      }

      const result = await submitNewSellerProduct(payload)
      const createdOffer = result.offer
      const createdDesign = result.design

      if (stagedPhotos.length === 0) {
        navigate('/seller/products', {
          replace: true,
          state: {
            feedback: `New craft design "${createdDesign?.design_name || payload.design_name}" (#${createdDesign?.design_id}) and Offer #${createdOffer.offerId} submitted for admin review.`,
          },
        })
        return
      }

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
            feedback: `New craft design "${createdDesign?.design_name || payload.design_name}" (#${createdDesign?.design_id}) and Offer #${createdOffer.offerId} submitted with ${latest.images?.length || stagedPhotos.length} photos for admin review.`,
          },
        })
      } catch (photoErr) {
        setIncompleteOffer({
          offerId: createdOffer.offerId,
          designId: createdDesign?.design_id,
          errorMessage:
            photoErr instanceof ApiError
              ? photoErr.message
              : 'Your new design and offer were submitted, but some photos failed to upload.',
        })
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
          message: 'Unable to submit your new craft design right now. Please try again.',
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className={styles.pageContainer}>
      <div className={styles.backRow}>
        <Link className={styles.backLink} to="/seller/products">
          ← Back to My Products
        </Link>
      </div>

      <header className={styles.pageHeader} aria-labelledby="add-new-product-heading">
        <h1 id="add-new-product-heading" className={styles.pageTitle}>
          Add New Product
        </h1>
        <p className={styles.pageSubtitle}>
          Propose a genuinely new craft design alongside your initial workshop offer.
          Submitted designs remain hidden from the public catalog until reviewed by an
          administrator.
        </p>
      </header>

      <div className={styles.guidanceBanner} role="note">
        <span>
          <strong>Already in the catalog?</strong> Use <strong>Add New Product</strong>{' '}
          only for genuinely new craft designs. Selling an existing catalog design?
        </span>
        <Link className={styles.guidanceLink} to="/seller/offers/new">
          Create Offer for Existing Design →
        </Link>
      </div>

      {incompleteOffer ? (
        <ErrorState
          title={`Design #${incompleteOffer.designId} & Offer #${incompleteOffer.offerId} submitted, but photo upload was incomplete`}
          message={`${incompleteOffer.errorMessage} Open the created offer directly to retry photo uploads without creating a duplicate design.`}
          action={
            <>
              <Button
                as={Link}
                to={`/seller/offers/${incompleteOffer.offerId}/edit`}
                variant="secondary"
                size="sm"
              >
                Open Offer #{incompleteOffer.offerId} to Upload Photos
              </Button>
              <Button as={Link} to="/seller/products" variant="outline" size="sm">
                Back to My Products
              </Button>
            </>
          }
        />
      ) : designsState.isLoading ? (
        <Card as="section" accent="forest" aria-label="Loading catalog categories">
          <CardBody>
            <LoadingIndicator label="Loading approved craft categories and districts…" />
          </CardBody>
        </Card>
      ) : designsState.error ? (
        <ErrorState
          title={
            designsState.error.status === 401
              ? 'Session expired'
              : 'Unable to load catalog categories'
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
          title="No approved craft categories found."
          description="At least one approved catalog category and district is required before proposing a new craft design."
          action={
            <Button as={Link} to="/seller/products" variant="secondary" size="sm">
              Back to My Products
            </Button>
          }
        />
      ) : (
        <form className={styles.sectionStack} onSubmit={handleSubmit} noValidate>
          {submitError ? (
            <ErrorState
              compact
              title={
                submitError.status === 401
                  ? 'Session expired'
                  : submitError.status === 409
                    ? 'Matching craft design already exists'
                    : 'Unable to submit product'
              }
              message={submitError.message}
              action={
                submitError.status === 401 ? (
                  <Button as={Link} to="/seller/login" variant="outline" size="sm">
                    Sign in again
                  </Button>
                ) : submitError.status === 409 ? (
                  <Button as={Link} to="/seller/offers/new" variant="secondary" size="sm">
                    Create Offer for Existing Design →
                  </Button>
                ) : null
              }
            />
          ) : null}

          <Card as="section" accent="gold" aria-labelledby="new-design-section-heading">
            <CardHeader
              headingId="new-design-section-heading"
              title="1. New Craft Design Details"
              subtitle="Submitted for admin catalog review before becoming visible to consumers"
            />
            <CardBody>
              <div className={dashStyles.formStack}>
                <TextField
                  label="Design Name"
                  name="design_name"
                  placeholder="e.g., Meenakari Kadwa Paithani-Border Banarasi Saree"
                  value={designName}
                  onChange={(e) => {
                    setDesignName(e.target.value)
                    clearFieldError('design_name')
                  }}
                  error={fieldErrors.design_name}
                  disabled={isSubmitting}
                  required
                />

                {nearDuplicateDesign ? (
                  <div className={styles.duplicateWarning} role="status">
                    <span>
                      Catalog already has{' '}
                      <strong>
                        {nearDuplicateDesign.title || nearDuplicateDesign.craftName}
                      </strong>{' '}
                      (Design #{nearDuplicateDesign.designId},{' '}
                      {nearDuplicateDesign.district}).
                    </span>
                    <Link className={styles.guidanceLink} to="/seller/offers/new">
                      Use Create Offer Instead →
                    </Link>
                  </div>
                ) : null}

                <div className={dashStyles.twoColGrid}>
                  <div className={styles.selectField}>
                    <label htmlFor={craftSelectId} className={styles.selectLabel}>
                      Craft Category *
                    </label>
                    <select
                      id={craftSelectId}
                      name="craft_name"
                      className={styles.selectControl}
                      value={effectiveCraft}
                      onChange={(e) => {
                        setSelectedCraft(e.target.value)
                        clearFieldError('craft_name')
                      }}
                      disabled={isSubmitting}
                      required
                    >
                      {craftCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.craft_name ? (
                      <p className={styles.fieldErrorText} role="alert">
                        {fieldErrors.craft_name}
                      </p>
                    ) : null}
                  </div>

                  <div className={styles.selectField}>
                    <label htmlFor={districtSelectId} className={styles.selectLabel}>
                      District *
                    </label>
                    <select
                      id={districtSelectId}
                      name="district"
                      className={styles.selectControl}
                      value={effectiveDistrict}
                      onChange={(e) => {
                        setSelectedDistrict(e.target.value)
                        clearFieldError('district')
                      }}
                      disabled={isSubmitting}
                      required
                    >
                      {districts.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.district ? (
                      <p className={styles.fieldErrorText} role="alert">
                        {fieldErrors.district}
                      </p>
                    ) : null}
                  </div>
                </div>

                <TextField
                  label="Design Description"
                  name="description"
                  multiline
                  rows={3}
                  placeholder="Factual description of weave, motif, technique, or regional craft form (minimum 15 characters)."
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value)
                    clearFieldError('description')
                  }}
                  error={fieldErrors.description}
                  disabled={isSubmitting}
                  hint="Seller-submitted descriptions are reviewed by an administrator before catalog publishing and are not automatically labeled verified heritage."
                  required
                />
              </div>
            </CardBody>
          </Card>

          <Card as="section" accent="forest" aria-labelledby="initial-offer-section-heading">
            <CardHeader
              headingId="initial-offer-section-heading"
              title="2. Initial Offer Listing"
              subtitle="Pricing, stock, material, and product-level evidence for independent review"
            />
            <CardBody>
              <div className={dashStyles.formStack}>
                <div className={dashStyles.twoColGrid}>
                  <TextField
                    label="Offer Listing Title (Optional)"
                    name="offer_title"
                    placeholder="Defaults to Design Name if left blank"
                    value={offerTitle}
                    onChange={(e) => {
                      setOfferTitle(e.target.value)
                      clearFieldError('offer_title')
                    }}
                    error={fieldErrors.offer_title}
                    disabled={isSubmitting}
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
                    label="Initial Stock"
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

                <TextField
                  label="Product Evidence Summary (Optional)"
                  name="evidence_summary"
                  multiline
                  rows={3}
                  placeholder="Describe loom method, raw material origin, or process proof for independent product review."
                  value={evidenceSummary}
                  onChange={(e) => {
                    setEvidenceSummary(e.target.value)
                    clearFieldError('evidence_summary')
                  }}
                  error={fieldErrors.evidence_summary}
                  disabled={isSubmitting}
                />
              </div>
            </CardBody>
          </Card>

          <SellerOfferGalleryManager
            mode="staged"
            stagedPhotos={stagedPhotos}
            disabled={isSubmitting}
            onAddStagedFiles={handleAddStagedFiles}
            onSetStagedCover={handleSetStagedCover}
            onMoveStagedPhoto={handleMoveStagedPhoto}
            onRemoveStagedPhoto={handleRemoveStagedPhoto}
          />

          <p className={styles.fieldHint}>
            Both your submitted craft design and your product evidence start in pending
            review and are reviewed separately by an administrator.
          </p>

          <div className={dashStyles.formActions}>
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              loading={isSubmitting}
              loadingText="Submitting Product…"
              disabled={isSubmitting}
            >
              Submit New Product
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/seller/products')}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

export function SellerNewProductPage() {
  const [retryKey, setRetryKey] = useState(0)

  return (
    <SellerNewProductContent
      key={retryKey}
      onRetry={() => setRetryKey((prev) => prev + 1)}
    />
  )
}

export default SellerNewProductPage
