import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  StatusBadge,
} from '../components/ui'
import { useAuth } from '../hooks/useAuth.js'
import {
  getDefaultRouteForRole,
  getLoginPathForRole,
} from '../services/authService.js'

function formatRoleLabel(roleValue) {
  if (roleValue === 'consumer') return 'customer'
  if (roleValue === 'seller') return 'seller'
  if (roleValue === 'admin') return 'administrator'
  return roleValue
}

export function UnauthorizedPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated, role, logout } = useAuth()

  const workspacePath = getDefaultRouteForRole(role)
  const requiredRoles = location.state?.requiredRoles
  const targetLoginPath = getLoginPathForRole(requiredRoles?.[0])

  function handleSwitchAccount() {
    navigate(targetLoginPath, { replace: true, state: { loggedOut: true } })
    logout()
  }

  return (
    <Card as="section" accent="terracotta" aria-labelledby="unauthorized-heading">
      <CardHeader
        headingAs="h1"
        headingId="unauthorized-heading"
        title="Access Restricted"
        subtitle="Your current account does not have permission to open this page."
        action={<StatusBadge kind="neutral" status="rejected" label="403 Unauthorized" />}
      />
      <CardBody>
        {isAuthenticated ? (
          <p>
            You are currently signed in with a{' '}
            <strong>{formatRoleLabel(role)}</strong> account
            {Array.isArray(requiredRoles) && requiredRoles.length > 0
              ? `, while this area requires ${requiredRoles.map(formatRoleLabel).join(' or ')} access`
              : ''}
            .
          </p>
        ) : (
          <p>
            Sign in with an authorized account to continue, or return to the
            HeritageSetu home page.
          </p>
        )}
      </CardBody>
      <CardFooter>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--hs-space-3)' }}>
          {isAuthenticated ? (
            <>
              <Button as={Link} to={workspacePath} variant="primary" size="sm">
                Go to Workspace
              </Button>
              <Button variant="outline" size="sm" onClick={handleSwitchAccount}>
                Switch Account
              </Button>
              <Button as={Link} to="/" variant="outline" size="sm">
                Back to Home
              </Button>
            </>
          ) : (
            <>
              <Button as={Link} to={targetLoginPath} variant="primary" size="sm">
                Sign In
              </Button>
              <Button as={Link} to="/" variant="outline" size="sm">
                Back to Home
              </Button>
            </>
          )}
        </div>
      </CardFooter>
    </Card>
  )
}

export default UnauthorizedPage
