import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  Button,
  ErrorState,
  PasswordField,
  StatusBadge,
  TextField,
} from '../../components/ui'
import { useAuth } from '../../hooks/useAuth.js'
import { ApiError } from '../../services/apiClient.js'
import { getDefaultRouteForRole } from '../../services/authService.js'
import { ArtisanAuthShell } from './ArtisanAuthShell.jsx'
import styles from './ArtisanAuthShell.module.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function resolveSellerDestination(fromPath) {
  if (
    typeof fromPath === 'string' &&
    fromPath.startsWith('/seller') &&
    !fromPath.startsWith('/seller/login') &&
    !fromPath.startsWith('/seller/register')
  ) {
    return fromPath
  }
  return getDefaultRouteForRole('seller')
}

function formatSignedInRole(roleValue) {
  if (roleValue === 'seller') return 'seller'
  if (roleValue === 'admin') return 'administrator'
  return 'customer'
}

export function SellerLoginPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const {
    isAuthenticated,
    role: currentRole,
    sessionNotice,
    clearSessionNotice,
    login,
    logout,
  } = useAuth()

  const prefilledEmail =
    typeof location.state?.registeredEmail === 'string'
      ? location.state.registeredEmail
      : ''

  const [email, setEmail] = useState(prefilledEmail)
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const abortControllerRef = useRef(null)

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  if (isAuthenticated && currentRole === 'seller') {
    const destination = resolveSellerDestination(location.state?.from)
    return <Navigate to={destination} replace />
  }

  const infoNotice =
    sessionNotice ||
    (location.state?.reason === 'expired'
      ? 'Your seller session expired. Please sign in again.'
      : location.state?.loggedOut
        ? 'You have been signed out of the Seller Portal.'
        : null)

  function validateInputs() {
    const nextErrors = {}
    const trimmedEmail = email.trim()

    if (!trimmedEmail) {
      nextErrors.email = 'Email address is required.'
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.'
    }

    if (!password) {
      nextErrors.password = 'Password is required.'
    }

    return nextErrors
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return

    clearSessionNotice()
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
      await login(
        {
          email,
          password,
          role: 'seller',
        },
        { signal: controller.signal },
      )

      const destination = resolveSellerDestination(location.state?.from)
      navigate(destination, { replace: true })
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
        setApiError('Unable to sign in right now. Please try again.')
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
      headingId="seller-login-heading"
      title="Seller Sign In"
      subtitle="Manage your products, profile, and orders."
    >
      {isAuthenticated && currentRole ? (
        <div className={styles.form}>
          <div className={styles.notice} role="status">
            <StatusBadge kind="info" status="info" label="Active Session" />
            <span>
              You are currently signed in with a{' '}
              {formatSignedInRole(currentRole)} account.
            </span>
          </div>
          <div className={styles.mismatchActions}>
            <Button
              as={Link}
              to={getDefaultRouteForRole(currentRole)}
              variant="secondary"
              size="sm"
            >
              Go to Workspace
            </Button>
            <Button variant="outline" size="sm" onClick={() => logout()}>
              Sign Out
            </Button>
          </div>
        </div>
      ) : (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {infoNotice ? (
            <div className={styles.notice} role="status">
              <StatusBadge kind="info" status="info" label="Notice" />
              <span>{infoNotice}</span>
            </div>
          ) : null}

          {apiError ? (
            <ErrorState compact title="Sign in failed" message={apiError} />
          ) : null}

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
            autoComplete="current-password"
            placeholder="Enter your password"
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

          <Button
            type="submit"
            variant="secondary"
            fullWidth
            loading={isSubmitting}
            loadingText="Signing in…"
          >
            Sign In
          </Button>
        </form>
      )}

      <div className={styles.switchLinkRow}>
        New to HeritageSetu?{' '}
        <Link to="/seller/register">Register as a seller</Link>
      </div>
    </ArtisanAuthShell>
  )
}

export default SellerLoginPage
