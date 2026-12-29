import { useCallback, useState } from 'react'
import {
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useOutletContext,
} from 'react-router-dom'
import { DashboardLayout, PublicLayout } from '../../components/layout'
import { Button, Card, CardBody, LoadingIndicator } from '../../components/ui'
import NotFoundPage from '../../routes/NotFoundPage.jsx'
import ProtectedRoute from '../../routes/ProtectedRoute.jsx'
import styles from './SellerDashboard.module.css'
import SellerCreateOfferPage from './SellerCreateOfferPage.jsx'
import SellerEditOfferPage from './SellerEditOfferPage.jsx'
import SellerLoginPage from './SellerLoginPage.jsx'
import SellerNewProductPage from './SellerNewProductPage.jsx'
import SellerOrdersPage from './SellerOrdersPage.jsx'
import SellerOverviewPage from './SellerOverviewPage.jsx'
import SellerProductsPage from './SellerProductsPage.jsx'
import SellerProfilePage from './SellerProfilePage.jsx'
import SellerRegisterPage from './SellerRegisterPage.jsx'
import {
  SELLER_STATUS_UNVERIFIED_MESSAGE,
  isKnownSellerStatus,
} from './sellerApi.js'
import { useSellerProfile } from './useSellerProfile.js'

const PENDING_LOCK_MESSAGE = 'Waiting for admin approval'
const REJECTED_LOCK_MESSAGE =
  'Account approval required. Review the feedback and update your details in My Profile to reapply.'

function OverviewIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  )
}

function ProductsIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </svg>
  )
}

function AddProductIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <line x1="12" y1="8" x2="12" y2="16" />
      <line x1="8" y1="12" x2="16" y2="12" />
    </svg>
  )
}

function OrdersIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  )
}

function ProfileIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20a8 8 0 0 1 16 0" />
    </svg>
  )
}

function SellerGateGuard() {
  const sellerContext = useOutletContext()
  const { profile, isLoading, error } = sellerContext

  if (isLoading && !profile) {
    return (
      <Card as="section" accent="forest" aria-label="Verifying seller account status">
        <CardBody>
          <LoadingIndicator label="Verifying seller account status…" />
        </CardBody>
      </Card>
    )
  }

  const status = profile?.verificationStatus ?? null
  const hasErrorOrUnknown = Boolean(error) || !profile || !isKnownSellerStatus(status)

  if (!hasErrorOrUnknown && status === 'approved') {
    return <Outlet context={sellerContext} />
  }

  const lockedNotice = hasErrorOrUnknown
    ? SELLER_STATUS_UNVERIFIED_MESSAGE
    : status === 'rejected'
      ? REJECTED_LOCK_MESSAGE
      : PENDING_LOCK_MESSAGE

  return <Navigate to="/seller" replace state={{ lockedNotice }} />
}

function SellerWorkspaceLayout() {
  const sellerState = useSellerProfile()
  const { profile, isLoading, error, reload } = sellerState
  const location = useLocation()
  const navigate = useNavigate()
  const [clickNotice, setClickNotice] = useState('')

  const status = profile?.verificationStatus ?? null
  const hasVerificationError =
    Boolean(error) || !profile || !isKnownSellerStatus(status)
  const isApproved = !isLoading && !hasVerificationError && status === 'approved'
  const isRejected = !isLoading && !hasVerificationError && status === 'rejected'

  const defaultLockedMessage =
    isLoading || hasVerificationError
      ? SELLER_STATUS_UNVERIFIED_MESSAGE
      : isRejected
        ? REJECTED_LOCK_MESSAGE
        : PENDING_LOCK_MESSAGE

  const navItems = [
    {
      to: '/seller',
      label: 'Overview',
      end: true,
      icon: <OverviewIcon />,
      locked: false,
    },
    {
      to: '/seller/products',
      label: 'My Products',
      icon: <ProductsIcon />,
      locked: !isApproved,
      lockedMessage: defaultLockedMessage,
    },
    {
      to: '/seller/products/new',
      label: 'Add New Product',
      icon: <AddProductIcon />,
      locked: !isApproved,
      lockedMessage: defaultLockedMessage,
    },
    {
      to: '/seller/orders',
      label: 'Orders',
      icon: <OrdersIcon />,
      locked: !isApproved,
      lockedMessage: defaultLockedMessage,
    },
    {
      to: '/seller/profile',
      label: 'My Profile',
      icon: <ProfileIcon />,
      locked: false,
    },
  ]

  const refreshProfile = useCallback(() => {
    setClickNotice('')
    reload()
  }, [reload])

  const handleLockedNavClick = useCallback(
    (item) => {
      setClickNotice(item.lockedMessage || defaultLockedMessage)
    },
    [defaultLockedMessage],
  )

  const handleDismissNotice = useCallback(() => {
    setClickNotice('')
    if (location.state?.lockedNotice) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.pathname, location.state, navigate])

  const routeLockedNotice =
    typeof location.state?.lockedNotice === 'string'
      ? location.state.lockedNotice
      : ''

  const activeLockedNotice = isApproved ? '' : clickNotice || routeLockedNotice
  const showNoticeRetry =
    activeLockedNotice === SELLER_STATUS_UNVERIFIED_MESSAGE || hasVerificationError

  const outletContext = {
    ...sellerState,
    reload: refreshProfile,
    refreshProfile,
  }

  return (
    <DashboardLayout
      portalName="Seller Portal"
      portalEyebrow="HeritageSetu"
      navItems={navItems}
      accountLabel={sellerState.profile?.name || 'Seller Account'}
      accountRole="Seller account"
      logoutPath="/seller/login"
      showHeaderAvatar
      headerAvatarUrl={sellerState.profile?.profileImageUrl || null}
      headerAvatarName={sellerState.profile?.name || 'Seller Account'}
      headerAvatarTo="/seller/profile"
      onLockedNavClick={handleLockedNavClick}
    >
      {activeLockedNotice ? (
        <div className={styles.lockedBanner} role="status" aria-live="polite">
          <div className={styles.lockedBannerBody}>
            <span>{activeLockedNotice}</span>
            {showNoticeRetry ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={refreshProfile}
              >
                Retry
              </Button>
            ) : null}
            {isRejected && location.pathname !== '/seller/profile' ? (
              <Link
                className={styles.lockedBannerLink}
                to="/seller/profile"
                onClick={() => setClickNotice('')}
              >
                Open My Profile →
              </Link>
            ) : null}
          </div>
          <button
            type="button"
            className={styles.lockedBannerDismiss}
            aria-label="Dismiss notice"
            onClick={handleDismissNotice}
          >
            ✕
          </button>
        </div>
      ) : null}
      <Outlet context={outletContext} />
    </DashboardLayout>
  )
}

export function SellerRoutes() {
  return (
    <Routes>
      <Route path="login" element={<SellerLoginPage />} />
      <Route path="register" element={<SellerRegisterPage />} />

      <Route
        element={
          <ProtectedRoute
            allowedRoles={['seller']}
            loginPath="/seller/login"
          />
        }
      >
        <Route element={<SellerWorkspaceLayout />}>
          <Route index element={<SellerOverviewPage />} />
          <Route path="profile" element={<SellerProfilePage />} />

          <Route element={<SellerGateGuard />}>
            <Route path="products" element={<SellerProductsPage />} />
            <Route path="products/new" element={<SellerNewProductPage />} />
            <Route path="offers/new" element={<SellerCreateOfferPage />} />
            <Route path="offers/:offerId/edit" element={<SellerEditOfferPage />} />
            <Route path="orders" element={<SellerOrdersPage />} />
          </Route>
        </Route>
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default SellerRoutes
