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
import { ConsumerAuthShell } from './ConsumerAuthShell.jsx'
import styles from './ConsumerAuthShell.module.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function resolveCustomerDestination(fromPath) {
  if (
    typeof fromPath !== 'string' ||
    !fromPath.startsWith('/') ||
    fromPath.startsWith('//')
  ) {
    return getDefaultRouteForRole('consumer')
  }

  const basePath = fromPath.split('?')[0]
  if (
    basePath === '/login' ||
    basePath === '/register' ||
    basePath === '/unauthorized' ||
    basePath.startsWith('/seller') ||
    basePath.startsWith('/admin')
  ) {
    return getDefaultRouteForRole('consumer')
  }

  return fromPath
}

function formatSignedInRole(roleValue) {
  if (roleValue === 'seller') return 'seller'
  if (roleValue === 'admin') return 'administrator'
  return 'customer'
}

export function LoginPage() {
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
    const previousTitle = document.title
    document.title = 'Sign In — HeritageSetu'
    return () => {
      document.title = previousTitle
      abortControllerRef.current?.abort()
    }
  }, [])

  if (isAuthenticated && currentRole === 'consumer') {
    const redirectTarget = resolveCustomerDestination(location.state?.from)
    return <Navigate to={redirectTarget} replace />
  }

  const infoNotice =
    sessionNotice ||
    (location.state?.reason === 'expired'
      ? 'Your session expired. Please sign in again.'
      : location.state?.loggedOut
        ? 'You have been signed out.'
        : prefilledEmail
          ? 'Your account is ready. Sign in to continue.'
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
          role: 'consumer',
        },
        { signal: controller.signal },
      )

      const destination = resolveCustomerDestination(location.state?.from)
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
    <ConsumerAuthShell
      headingId="customer-login-heading"
      title="Sign In"
      subtitle="Welcome back to HeritageSetu."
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
              variant="primary"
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
            <ErrorState compact title="Unable to sign in" message={apiError} />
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
            variant="primary"
            fullWidth
            loading={isSubmitting}
            loadingText="Signing in…"
          >
            Sign In
          </Button>
        </form>
      )}

      <div className={styles.switchLinkRow}>
        New to HeritageSetu? <Link to="/register">Create an account</Link>
      </div>
    </ConsumerAuthShell>
  )
}

export default LoginPage
