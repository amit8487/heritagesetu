import { useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  ErrorState,
  LoadingIndicator,
  SellerStatusBadge,
  TextField,
} from '../../components/ui'
import { ApiError } from '../../services/apiClient.js'
import { SellerAvatar } from './SellerAvatar.jsx'
import {
  deleteSellerAvatar,
  formatReviewedTimestamp,
  getVerificationGuidance,
  updateSellerProfile,
  uploadSellerAvatar,
} from './sellerApi.js'
import styles from './SellerDashboard.module.css'

const MAX_AVATAR_BYTES = 2 * 1024 * 1024
const ALLOWED_AVATAR_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const ALLOWED_AVATAR_EXTENSIONS = /\.(jpe?g|png|webp)$/i

function buildFormState(profile) {
  return {
    name: profile?.name || '',
    district: profile?.district || '',
    craft: profile?.craft || '',
    personal_story: profile?.personalStory || '',
    credential_summary: profile?.credentialSummary || '',
  }
}

export function SellerProfilePage() {
  const { profile, setProfile, isLoading, error, reload } = useOutletContext()

  const [isEditing, setIsEditing] = useState(false)
  const [formValues, setFormValues] = useState(() => buildFormState(profile))
  const [fieldErrors, setFieldErrors] = useState({})
  const [saveError, setSaveError] = useState(null)
  const [saveSuccess, setSaveSuccess] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const fileInputRef = useRef(null)
  const [avatarBusyAction, setAvatarBusyAction] = useState(null) // 'upload' | 'delete' | null
  const [avatarError, setAvatarError] = useState(null)
  const [avatarSuccess, setAvatarSuccess] = useState('')

  if (isLoading && !profile) {
    return (
      <Card as="section" accent="forest" aria-label="Loading seller profile">
        <CardBody>
          <LoadingIndicator label="Loading workshop profile…" />
        </CardBody>
      </Card>
    )
  }

  if (error && !profile) {
    return (
      <ErrorState
        title="Unable to load your profile"
        message={error.message}
        onRetry={reload}
      />
    )
  }

  if (!profile) {
    return (
      <ErrorState
        title="Profile not available"
        message="No seller profile details were returned by the server."
        onRetry={reload}
      />
    )
  }

  const guidance = getVerificationGuidance(
    profile.verificationStatus,
    profile.reviewReason,
  )
  const reviewedLabel = formatReviewedTimestamp(profile.reviewedAt)

  function handleStartEdit() {
    setFormValues(buildFormState(profile))
    setFieldErrors({})
    setSaveError(null)
    setSaveSuccess('')
    setIsEditing(true)
  }

  function handleCancelEdit() {
    setIsEditing(false)
    setFieldErrors({})
    setSaveError(null)
  }

  function handleFieldChange(field, value) {
    setFormValues((prev) => ({ ...prev, [field]: value }))
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }))
    }
    if (saveError) {
      setSaveError(null)
    }
  }

  function handleChooseAvatar() {
    if (avatarBusyAction) return
    setAvatarError(null)
    setAvatarSuccess('')
    fileInputRef.current?.click()
  }

  async function handleAvatarFileChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || avatarBusyAction) return

    setAvatarError(null)
    setAvatarSuccess('')

    const mimeType = (file.type || '').toLowerCase()
    const typeAllowed = mimeType
      ? ALLOWED_AVATAR_MIME_TYPES.has(mimeType)
      : ALLOWED_AVATAR_EXTENSIONS.test(file.name || '')

    if (!typeAllowed) {
      setAvatarError({
        status: 415,
        message: 'Unsupported image format. Please choose a JPEG, PNG, or WebP file.',
      })
      return
    }

    if (file.size <= 0) {
      setAvatarError({
        status: 422,
        message: 'Selected image file is empty.',
      })
      return
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError({
        status: 413,
        message: 'Profile photo exceeds the 2 MB maximum size limit.',
      })
      return
    }

    setAvatarBusyAction('upload')
    try {
      const updated = await uploadSellerAvatar(file)
      setProfile(updated)
      setAvatarSuccess('Profile photo updated.')
    } catch (err) {
      if (err instanceof ApiError) {
        setAvatarError({ status: err.status, message: err.message })
      } else {
        setAvatarError({
          status: 0,
          message: 'Unable to upload profile photo right now. Please try again.',
        })
      }
    } finally {
      setAvatarBusyAction(null)
    }
  }

  async function handleRemoveAvatar() {
    if (!profile.profileImageUrl || avatarBusyAction) return
    setAvatarError(null)
    setAvatarSuccess('')
    setAvatarBusyAction('delete')

    try {
      const updated = await deleteSellerAvatar()
      setProfile(updated)
      setAvatarSuccess('Profile photo removed.')
    } catch (err) {
      if (err instanceof ApiError) {
        setAvatarError({ status: err.status, message: err.message })
      } else {
        setAvatarError({
          status: 0,
          message: 'Unable to remove profile photo right now. Please try again.',
        })
      }
    } finally {
      setAvatarBusyAction(null)
    }
  }

  function buildChangedPayload() {
    const payload = {}
    const trimmedName = formValues.name.trim()
    const trimmedDistrict = formValues.district.trim()
    const trimmedCraft = formValues.craft.trim()
    const trimmedStory = formValues.personal_story.trim()
    const trimmedCredentials = formValues.credential_summary.trim()

    if (trimmedName !== (profile.name || '')) {
      payload.name = trimmedName
    }
    if (trimmedDistrict !== (profile.district || '')) {
      payload.district = trimmedDistrict
    }
    if (trimmedCraft !== (profile.craft || '')) {
      payload.craft = trimmedCraft
    }
    if (trimmedStory !== (profile.personalStory || '')) {
      payload.personal_story = trimmedStory
    }
    if (trimmedCredentials !== (profile.credentialSummary || '')) {
      payload.credential_summary = trimmedCredentials
    }
    return payload
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSaving) return

    setSaveError(null)
    setSaveSuccess('')

    const nextFieldErrors = {}
    if (!formValues.name.trim()) {
      nextFieldErrors.name = 'Artisan or workshop name is required.'
    }
    if (!formValues.district.trim()) {
      nextFieldErrors.district = 'District is required.'
    }
    if (!formValues.craft.trim()) {
      nextFieldErrors.craft = 'Primary craft is required.'
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      return
    }

    const changedPayload = buildChangedPayload()
    if (Object.keys(changedPayload).length === 0) {
      setSaveError({
        status: 0,
        message: 'No changes detected. Update at least one field before saving.',
      })
      return
    }

    setFieldErrors({})
    setIsSaving(true)

    try {
      const wasApproved = profile.verificationStatus === 'approved'
      const updated = await updateSellerProfile(changedPayload)
      setProfile(updated)
      setIsEditing(false)

      if (wasApproved && updated.verificationStatus === 'pending') {
        setSaveSuccess(
          'Profile saved. Because material identity or credential fields changed, your account status has been reset to pending for administrator re-verification.',
        )
      } else {
        setSaveSuccess('Your workshop profile has been updated.')
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors)
        }
        setSaveError({ status: err.status, message: err.message })
      } else {
        setSaveError({
          status: 0,
          message: 'Unable to save profile changes right now. Please try again.',
        })
      }
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className={styles.pageStack}>
      <Card as="section" accent="forest" aria-labelledby="seller-profile-heading">
        <CardHeader
          headingAs="h1"
          headingId="seller-profile-heading"
          title="My Workshop Profile"
          subtitle="Authenticated details synced with GET /seller/me and PATCH /seller/me"
          action={
            <div className={styles.headerActions}>
              <SellerStatusBadge status={profile.verificationStatus} />
              {!isEditing ? (
                <Button variant="secondary" size="sm" onClick={handleStartEdit}>
                  Edit Profile
                </Button>
              ) : null}
            </div>
          }
        />

        <CardBody>
          <div className={styles.avatarSection} aria-labelledby="profile-photo-heading">
            <SellerAvatar
              name={profile.name}
              email={profile.email}
              imageUrl={profile.profileImageUrl}
              size="lg"
            />
            <div className={styles.avatarControls}>
              <div>
                <h2 id="profile-photo-heading" className={styles.avatarHeading}>
                  Workshop Profile Picture
                </h2>
                <p className={styles.avatarHint}>
                  JPEG, PNG, or WebP · Max 2 MB. Updating your photo does not reset
                  verification status.
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className={styles.srOnlyInput}
                onChange={handleAvatarFileChange}
                aria-label="Choose profile picture file"
              />

              <div className={styles.avatarActions}>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleChooseAvatar}
                  loading={avatarBusyAction === 'upload'}
                  loadingText="Uploading…"
                  disabled={Boolean(avatarBusyAction) || isSaving}
                >
                  {profile.profileImageUrl ? 'Replace Photo' : 'Upload Photo'}
                </Button>

                {profile.profileImageUrl ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleRemoveAvatar}
                    loading={avatarBusyAction === 'delete'}
                    loadingText="Removing…"
                    disabled={Boolean(avatarBusyAction) || isSaving}
                  >
                    Remove Photo
                  </Button>
                ) : null}
              </div>

              {avatarSuccess ? (
                <div className={styles.successBanner} role="status" aria-live="polite">
                  {avatarSuccess}
                </div>
              ) : null}

              {avatarError ? (
                <ErrorState
                  compact
                  title={
                    avatarError.status === 401
                      ? 'Session expired'
                      : 'Profile photo update failed'
                  }
                  message={avatarError.message}
                  action={
                    avatarError.status === 401 ? (
                      <Button as={Link} to="/seller/login" variant="outline" size="sm">
                        Sign in again
                      </Button>
                    ) : null
                  }
                />
              ) : null}
            </div>
          </div>

          {saveSuccess ? (
            <div className={styles.successBanner} role="status" aria-live="polite">
              {saveSuccess}
            </div>
          ) : null}

          {error ? (
            <ErrorState
              compact
              title="Refresh failed"
              message={error.message}
              onRetry={reload}
            />
          ) : null}

          {isEditing ? (
            <form className={styles.formStack} onSubmit={handleSubmit} noValidate>
              <div className={styles.warningBanner} role="note">
                Material changes to your artisan/workshop name, district, primary
                craft, or credential summary will reset your account status to{' '}
                <strong>pending</strong> for administrator re-verification. Publishing
                new offers is paused until re-approved.
              </div>

              {saveError ? (
                <ErrorState
                  compact
                  title={
                    saveError.status === 401
                      ? 'Session expired'
                      : 'Unable to update profile'
                  }
                  message={saveError.message}
                  action={
                    saveError.status === 401 ? (
                      <Button as={Link} to="/seller/login" variant="outline" size="sm">
                        Sign in again
                      </Button>
                    ) : null
                  }
                />
              ) : null}

              <div className={styles.twoColGrid}>
                <TextField
                  label="Artisan / Workshop Name"
                  name="name"
                  value={formValues.name}
                  onChange={(e) => handleFieldChange('name', e.target.value)}
                  error={fieldErrors.name}
                  disabled={isSaving}
                  required
                />

                <TextField
                  label="District"
                  name="district"
                  value={formValues.district}
                  onChange={(e) => handleFieldChange('district', e.target.value)}
                  error={fieldErrors.district}
                  disabled={isSaving}
                  required
                />

                <TextField
                  label="Primary Craft"
                  name="craft"
                  value={formValues.craft}
                  onChange={(e) => handleFieldChange('craft', e.target.value)}
                  error={fieldErrors.craft}
                  disabled={isSaving}
                  required
                />

                <div className={styles.detailItem}>
                  <span className={styles.detailLabel}>Account Email (Read-Only)</span>
                  <p className={styles.detailValue}>{profile.email}</p>
                </div>
              </div>

              <TextField
                label="Personal / Workshop Story"
                name="personal_story"
                multiline
                rows={4}
                value={formValues.personal_story}
                onChange={(e) => handleFieldChange('personal_story', e.target.value)}
                error={fieldErrors.personal_story}
                disabled={isSaving}
                hint="Ordinary personal story updates do not trigger re-verification."
              />

              <TextField
                label="Credential Summary"
                name="credential_summary"
                multiline
                rows={3}
                value={formValues.credential_summary}
                onChange={(e) =>
                  handleFieldChange('credential_summary', e.target.value)
                }
                error={fieldErrors.credential_summary}
                disabled={isSaving}
                hint="Editing credentials resets verification status to pending for admin review."
              />

              <div className={styles.formActions}>
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  loading={isSaving}
                  loadingText="Saving Profile…"
                >
                  Save Profile
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCancelEdit}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <dl className={styles.detailList}>
              <div className={styles.detailItem}>
                <dt className={styles.detailLabel}>Workshop / Artisan Name</dt>
                <dd className={styles.detailValue}>{profile.name}</dd>
              </div>

              <div className={styles.detailItem}>
                <dt className={styles.detailLabel}>Account Email (Read-Only)</dt>
                <dd className={styles.detailValue}>
                  {profile.email || (
                    <span className={styles.detailMuted}>Not provided</span>
                  )}
                </dd>
              </div>

              <div className={styles.detailItem}>
                <dt className={styles.detailLabel}>District</dt>
                <dd className={styles.detailValue}>
                  {profile.district || (
                    <span className={styles.detailMuted}>Not provided</span>
                  )}
                </dd>
              </div>

              <div className={styles.detailItem}>
                <dt className={styles.detailLabel}>Primary Craft</dt>
                <dd className={styles.detailValue}>
                  {profile.craft || (
                    <span className={styles.detailMuted}>Not provided</span>
                  )}
                </dd>
              </div>

              <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
                <dt className={styles.detailLabel}>
                  Artisan Public ID (UUID4 · Read-Only)
                </dt>
                <dd className={styles.detailValue}>
                  {profile.publicId ? (
                    <code className={styles.monoId}>{profile.publicId}</code>
                  ) : (
                    <span className={styles.detailMuted}>Unavailable</span>
                  )}
                </dd>
              </div>

              <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
                <dt className={styles.detailLabel}>Personal / Workshop Story</dt>
                <dd className={styles.detailValue}>
                  {profile.personalStory ? (
                    profile.personalStory
                  ) : (
                    <span className={styles.detailMuted}>
                      No workshop story added yet.
                    </span>
                  )}
                </dd>
              </div>

              <div className={`${styles.detailItem} ${styles.detailItemFull}`}>
                <dt className={styles.detailLabel}>Credential Summary</dt>
                <dd className={styles.detailValue}>
                  {profile.credentialSummary ? (
                    profile.credentialSummary
                  ) : (
                    <span className={styles.detailMuted}>
                      No credential summary provided.
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          )}
        </CardBody>

        {!isEditing ? (
          <CardFooter>
            <Button
              variant="secondary"
              size="sm"
              onClick={reload}
              loading={isLoading}
              loadingText="Refreshing…"
            >
              Refresh Profile
            </Button>
            <Button as={Link} to="/seller" variant="outline" size="sm">
              Back to Overview
            </Button>
          </CardFooter>
        ) : null}
      </Card>

      <Card as="section" accent="gold" aria-labelledby="seller-review-heading">
        <CardHeader
          headingId="seller-review-heading"
          title="Verification &amp; Review Record"
          action={<SellerStatusBadge status={profile.verificationStatus} />}
        />
        <CardBody>
          <div
            className={[
              styles.statusCallout,
              styles[`status${guidance.tone}`] || styles.statuspending,
            ].join(' ')}
            role="status"
          >
            <h3 className={styles.statusHeading}>{guidance.heading}</h3>
            <p className={styles.statusText}>{guidance.summary}</p>
            <p className={styles.statusNote}>{guidance.note}</p>
          </div>

          <dl className={styles.detailList}>
            <div className={styles.detailItem}>
              <dt className={styles.detailLabel}>Last Reviewed</dt>
              <dd className={styles.detailValue}>
                {reviewedLabel || (
                  <span className={styles.detailMuted}>Not yet reviewed</span>
                )}
              </dd>
            </div>

            <div className={styles.detailItem}>
              <dt className={styles.detailLabel}>Reviewer Reason</dt>
              <dd className={styles.detailValue}>
                {profile.reviewReason || (
                  <span className={styles.detailMuted}>No review note recorded</span>
                )}
              </dd>
            </div>
          </dl>
        </CardBody>
      </Card>
    </div>
  )
}

export default SellerProfilePage
