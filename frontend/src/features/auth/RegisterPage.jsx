import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import {
  Button,
  ErrorState,
  PasswordField,
  TextField,
} from '../../components/ui'
import { useAuth } from '../../hooks/useAuth.js'
import { ApiError } from '../../services/apiClient.js'
import {
  getDefaultRouteForRole,
  registerConsumer,
} from '../../services/authService.js'
import { ConsumerAuthShell } from './ConsumerAuthShell.jsx'
import styles from './ConsumerAuthShell.module.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function RegisterPage() {
  const { isAuthenticated, role: currentRole } = useAuth()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [createdAccount, setCreatedAccount] = useState(null)

  const abortControllerRef = useRef(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Create Account — HeritageSetu'
    return () => {
      document.title = previousTitle
      abortControllerRef.current?.abort()
    }
  }, [])

  if (isAuthenticated && currentRole === 'consumer') {
    return <Navigate to={getDefaultRouteForRole('consumer')} replace />
  }

  function validateInputs() {
    const nextErrors = {}
    const trimmedName = name.trim()
    const trimmedEmail = email.trim()

    if (!trimmedName) {
      nextErrors.name = 'Full name is required.'
    } else if (trimmedName.length > 120) {
      nextErrors.name = 'Name must be 120 characters or fewer.'
    }

    if (!trimmedEmail) {
      nextErrors.email = 'Email address is required.'
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.'
    }

    if (!password) {
      nextErrors.password = 'Password is required.'
    } else if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.'
    } else if (password.length > 128) {
      nextErrors.password = 'Password must be 128 characters or fewer.'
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
      const created = await registerConsumer(
        { name, email, password },
        { signal: controller.signal },
      )
      setCreatedAccount(created)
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
        setApiError('Unable to create your account right now. Please try again.')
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
      headingId="customer-register-heading"
      title="Create an Account"
      subtitle="Join HeritageSetu and discover traditional Indian crafts."
    >
      {createdAccount ? (
        <div className={styles.successBox} role="status">
          <h2 className={styles.successTitle}>Account Created</h2>
          <p className={styles.successText}>
            Welcome, <strong>{createdAccount.name}</strong>. Your account for{' '}
            <strong>{createdAccount.email}</strong> is ready. Sign in to
            continue.
          </p>
          <div>
            <Button
              as={Link}
              to="/login"
              state={{ registeredEmail: createdAccount.email }}
              variant="primary"
            >
              Sign In
            </Button>
          </div>
        </div>
      ) : (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {apiError ? (
            <ErrorState
              compact
              title="Registration failed"
              message={apiError}
            />
          ) : null}

          <TextField
            label="Full name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Your full name"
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
            placeholder="Create a password"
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

          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={isSubmitting}
            loadingText="Creating account…"
          >
            Create Account
          </Button>
        </form>
      )}

      <div className={styles.switchLinkRow}>
        Already have an account? <Link to="/login">Sign in</Link>
      </div>
    </ConsumerAuthShell>
  )
}

export default RegisterPage
