import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import {
  Button,
  ErrorState,
  PasswordField,
  SellerStatusBadge,
  TextField,
} from '../../components/ui'
import { useAuth } from '../../hooks/useAuth.js'
import { ApiError } from '../../services/apiClient.js'
import {
  getDefaultRouteForRole,
  registerSeller,
} from '../../services/authService.js'
import { ArtisanAuthShell } from './ArtisanAuthShell.jsx'
import styles from './ArtisanAuthShell.module.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function SellerRegisterPage() {
  const { isAuthenticated, role: currentRole } = useAuth()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [district, setDistrict] = useState('')
  const [craft, setCraft] = useState('')
  const [personalStory, setPersonalStory] = useState('')
  const [credentialSummary, setCredentialSummary] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [createdSeller, setCreatedSeller] = useState(null)

  const abortControllerRef = useRef(null)

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  if (isAuthenticated && currentRole === 'seller') {
    return <Navigate to={getDefaultRouteForRole('seller')} replace />
  }

  function validateInputs() {
    const nextErrors = {}

    if (!name.trim()) {
      nextErrors.name = 'Artisan or workshop name is required.'
    } else if (name.trim().length > 120) {
      nextErrors.name = 'Name must be 120 characters or fewer.'
    }

    if (!email.trim()) {
      nextErrors.email = 'Email address is required.'
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.'
    }

    if (!password) {
      nextErrors.password = 'Password is required.'
    } else if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.'
    } else if (password.length > 128) {
      nextErrors.password = 'Password must be 128 characters or fewer.'
    }

    if (!district.trim()) {
      nextErrors.district = 'District is required.'
    } else if (district.trim().length > 120) {
      nextErrors.district = 'District must be 120 characters or fewer.'
    }

    if (!craft.trim()) {
      nextErrors.craft = 'Primary craft is required.'
    } else if (craft.trim().length > 120) {
      nextErrors.craft = 'Primary craft must be 120 characters or fewer.'
    }

    if (personalStory.trim().length > 2000) {
      nextErrors.personal_story = 'Craft story must be 2000 characters or fewer.'
    }

    if (credentialSummary.trim().length > 1000) {
      nextErrors.credential_summary = 'Credentials summary must be 1000 characters or fewer.'
    }

    return nextErrors
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return

    setApiError('')
    const nextFieldErrors = validateInputs()
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      return
    }

    setFieldErrors({})
    setIsSubmitting(true)

    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    try {
      const created = await registerSeller(
        {
          name,
          email,
          password,
          district,
          craft,
          personal_story: personalStory,
          credential_summary: credentialSummary,
        },
        { signal: controller.signal },
      )
      setCreatedSeller(created)
    } catch (error) {
      if (error instanceof ApiError && error.isAborted) {
        return
      }

      if (error instanceof ApiError) {
        if (error.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
          setFieldErrors(error.fieldErrors)
        }
        setApiError(error.message)
      } else {
        setApiError('Unable to submit seller registration right now.')
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
      setIsSubmitting(false)
    }
  }

  return (
    <ArtisanAuthShell
      headingId="seller-register-heading"
      title="Seller Registration"
      subtitle="Join HeritageSetu and showcase your craft to customers."
    >
      {createdSeller ? (
        <div className={styles.pendingConfirmation} role="status">
          <div className={styles.confirmationHeader}>
            <h2 className={styles.confirmationTitle}>
              Application Submitted
            </h2>
            <SellerStatusBadge status={createdSeller.verification_status} />
          </div>

          <p className={styles.confirmationText}>
            Your seller account for <strong>{createdSeller.name}</strong> (
            {createdSeller.craft}, {createdSeller.district}) has been created
            with <strong>{createdSeller.email}</strong>.
          </p>

          <p className={styles.confirmationText}>
            Your account verification status is{' '}
            <strong>{createdSeller.verification_status}</strong>. An
            administrator must approve your seller profile before your product
            listings appear publicly on HeritageSetu.
          </p>

          <div>
            <Button
              as={Link}
              to="/seller/login"
              state={{ registeredEmail: createdSeller.email }}
              variant="secondary"
            >
              Sign In
            </Button>
          </div>
        </div>
      ) : (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <p className={styles.requiredNote}>
            Fields marked * are required.
          </p>

          {apiError ? (
            <ErrorState
              compact
              title="Registration failed"
              message={apiError}
            />
          ) : null}

          <TextField
            label="Artisan or Workshop Name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Your name or workshop name"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (apiError) setApiError('')
              if (fieldErrors.name) {
                setFieldErrors((prev) => ({ ...prev, name: '' }))
              }
            }}
            error={fieldErrors.name}
            disabled={isSubmitting}
            required
          />

          <div className={styles.twoColRow}>
            <TextField
              label="Email address"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                if (apiError) setApiError('')
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: '' }))
                }
              }}
              error={fieldErrors.email}
              disabled={isSubmitting}
              required
            />

            <PasswordField
              label="Password"
              name="password"
              autoComplete="new-password"
              placeholder="Create password"
              hint="Minimum 6 characters."
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                if (apiError) setApiError('')
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: '' }))
                }
              }}
              error={fieldErrors.password}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className={styles.twoColRow}>
            <TextField
              label="District"
              name="district"
              type="text"
              placeholder="e.g. Varanasi"
              value={district}
              onChange={(event) => {
                setDistrict(event.target.value)
                if (apiError) setApiError('')
                if (fieldErrors.district) {
                  setFieldErrors((prev) => ({ ...prev, district: '' }))
                }
              }}
              error={fieldErrors.district}
              disabled={isSubmitting}
              required
            />

            <TextField
              label="Primary Craft"
              name="craft"
              type="text"
              placeholder="e.g. Banarasi Saree"
              value={craft}
              onChange={(event) => {
                setCraft(event.target.value)
                if (apiError) setApiError('')
                if (fieldErrors.craft) {
                  setFieldErrors((prev) => ({ ...prev, craft: '' }))
                }
              }}
              error={fieldErrors.craft}
              disabled={isSubmitting}
              required
            />
          </div>

          <TextField
            label="Craft Story (Optional)"
            name="personal_story"
            multiline
            rows={2}
            placeholder="Share your craft background or weaving tradition"
            value={personalStory}
            onChange={(event) => {
              setPersonalStory(event.target.value)
              if (fieldErrors.personal_story) {
                setFieldErrors((prev) => ({ ...prev, personal_story: '' }))
              }
            }}
            error={fieldErrors.personal_story}
            disabled={isSubmitting}
          />

          <TextField
            label="Craft Credentials Summary (Optional)"
            name="credential_summary"
            multiline
            rows={2}
            placeholder="Share artisan card, cluster, or craft recognition details"
            value={credentialSummary}
            onChange={(event) => {
              setCredentialSummary(event.target.value)
              if (fieldErrors.credential_summary) {
                setFieldErrors((prev) => ({ ...prev, credential_summary: '' }))
              }
            }}
            error={fieldErrors.credential_summary}
            disabled={isSubmitting}
          />

          <Button
            type="submit"
            variant="secondary"
            fullWidth
            loading={isSubmitting}
            loadingText="Submitting application…"
          >
            Submit Application
          </Button>
        </form>
      )}

      <div className={styles.switchLinkRow}>
        Already registered? <Link to="/seller/login">Sign in</Link>
      </div>
    </ArtisanAuthShell>
  )
}

export default SellerRegisterPage
