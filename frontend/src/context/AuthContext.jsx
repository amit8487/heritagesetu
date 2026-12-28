import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { configureApiClient } from '../services/apiClient.js'
import { loginWithCredentials } from '../services/authService.js'
import { AuthContext } from './authContextObject.js'

const EMPTY_SESSION = {
  token: null,
  role: null,
  email: null,
  expiresAt: null,
}

/**
 * Decode JWT payload claims purely to inspect client-side UX expiration (`exp`).
 * Never use client-decoded claims for authorization decisions.
 */
function parseTokenExpirationMs(token) {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    const decoded = JSON.parse(atob(padded))
    if (typeof decoded?.exp === 'number' && Number.isFinite(decoded.exp)) {
      return decoded.exp * 1000
    }
    return null
  } catch {
    return null
  }
}

export function AuthProvider({ children, initialSession = null }) {
  // Store tokens in memory only for the initial prototype.
  // Refreshing the browser resets React state and requires signing in again.
  const [session, setSession] = useState(() => initialSession || EMPTY_SESSION)
  const [isInitializing] = useState(false)
  const [sessionNotice, setSessionNotice] = useState(null)

  const tokenRef = useRef(session.token)

  useEffect(() => {
    tokenRef.current = session.token
  }, [session.token])

  const expireSession = useCallback(() => {
    tokenRef.current = null
    setSession((prev) => (prev.token ? EMPTY_SESSION : prev))
    setSessionNotice('Your session expired. Please sign in again.')
  }, [])

  useEffect(() => {
    configureApiClient({
      getToken: () => tokenRef.current,
      onUnauthorized: () => {
        expireSession()
      },
    })

    return () => {
      configureApiClient({ getToken: null, onUnauthorized: null })
    }
  }, [expireSession])

  useEffect(() => {
    if (!session.token || !session.expiresAt) return undefined

    const remainingMs = session.expiresAt - Date.now()
    const timer = setTimeout(
      () => {
        expireSession()
      },
      Math.max(remainingMs, 0),
    )

    return () => clearTimeout(timer)
  }, [session.token, session.expiresAt, expireSession])

  const login = useCallback(async ({ email, password, role }, options = {}) => {
    const authResult = await loginWithCredentials(
      { email, password, role },
      options,
    )

    const normalizedEmail = email.trim().toLowerCase()
    const expiresAt = parseTokenExpirationMs(authResult.accessToken)
    tokenRef.current = authResult.accessToken
    setSessionNotice(null)
    setSession({
      token: authResult.accessToken,
      role: authResult.role,
      email: normalizedEmail,
      expiresAt,
    })

    return {
      role: authResult.role,
      email: normalizedEmail,
      tokenType: authResult.tokenType,
    }
  }, [])

  const logout = useCallback((reason = null) => {
    tokenRef.current = null
    setSession(EMPTY_SESSION)
    setSessionNotice(reason)
  }, [])

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null)
  }, [])

  const hasRole = useCallback(
    (allowedRoles) => {
      if (!session.token || !session.role) return false
      if (!allowedRoles || allowedRoles.length === 0) return true
      return allowedRoles.includes(session.role)
    },
    [session.token, session.role],
  )

  const value = useMemo(() => {
    const isAuthenticated = Boolean(session.token && session.role)
    return {
      isInitializing,
      isAuthenticated,
      token: session.token,
      role: session.role,
      user: isAuthenticated
        ? { email: session.email, role: session.role }
        : null,
      expiresAt: session.expiresAt,
      sessionNotice,
      clearSessionNotice,
      hasRole,
      login,
      logout,
    }
  }, [
    isInitializing,
    session,
    sessionNotice,
    clearSessionNotice,
    hasRole,
    login,
    logout,
  ])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
