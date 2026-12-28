import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Card, CardBody, LoadingIndicator } from '../components/ui'
import { useAuth } from '../hooks/useAuth.js'
import { getLoginPathForRole } from '../services/authService.js'

/**
 * Frontend route guard backed by AuthContext.
 *
 * Shows a loading state while auth state initializes, redirects unauthenticated
 * users to the matching role login route, and redirects mismatched roles to
 * `/unauthorized` without clearing their active session.
 */
export function ProtectedRoute({
  allowedRoles = [],
  loginPath,
  unauthorizedPath = '/unauthorized',
  children,
}) {
  const location = useLocation()
  const { isInitializing, isAuthenticated, role, sessionNotice } = useAuth()

  const resolvedLoginPath =
    loginPath || getLoginPathForRole(allowedRoles[0] || 'consumer')

  if (isInitializing) {
    return (
      <Card as="section" aria-label="Authentication check">
        <CardBody>
          <LoadingIndicator label="Verifying authentication…" />
        </CardBody>
      </Card>
    )
  }

  if (!isAuthenticated) {
    const requestedPath = `${location.pathname}${location.search}`
    return (
      <Navigate
        to={resolvedLoginPath}
        replace
        state={{
          from: requestedPath,
          reason: sessionNotice ? 'expired' : 'unauthenticated',
        }}
      />
    )
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return (
      <Navigate
        to={unauthorizedPath}
        replace
        state={{
          from: location.pathname,
          requiredRoles: allowedRoles,
          currentRole: role,
        }}
      />
    )
  }

  return children ?? <Outlet />
}

export default ProtectedRoute
