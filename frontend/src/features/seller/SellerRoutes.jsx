import { Outlet, Route, Routes } from 'react-router-dom'
import { DashboardLayout, PublicLayout } from '../../components/layout'
import NotFoundPage from '../../routes/NotFoundPage.jsx'
import ProtectedRoute from '../../routes/ProtectedRoute.jsx'
import SellerLoginPage from './SellerLoginPage.jsx'
import SellerOverviewPage from './SellerOverviewPage.jsx'
import SellerProfilePage from './SellerProfilePage.jsx'
import SellerRegisterPage from './SellerRegisterPage.jsx'
import SellerSectionPlaceholderPage from './SellerSectionPlaceholderPage.jsx'
import { useSellerProfile } from './useSellerProfile.js'

const SELLER_NAV_ITEMS = [
  { to: '/seller', label: 'Overview', end: true },
  { to: '/seller/profile', label: 'My Profile' },
  { to: '/seller/products', label: 'My Products' },
  { to: '/seller/orders', label: 'Orders' },
]

function SellerWorkspaceLayout() {
  const sellerState = useSellerProfile()

  return (
    <DashboardLayout
      portalName="Seller Portal"
      portalEyebrow="HeritageSetu"
      navItems={SELLER_NAV_ITEMS}
      accountLabel={sellerState.profile?.name || 'Seller Account'}
      accountRole="Seller account"
      logoutPath="/seller/login"
    >
      <Outlet context={sellerState} />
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
          <Route
            path="products"
            element={
              <SellerSectionPlaceholderPage
                title="My Products"
                subtitle="Craft offer listings and product evidence status"
                description="Once enabled in the next phase, approved sellers will manage their craft offers here."
                plannedCapabilities={[
                  'List and filter your published craft offers with live evidence states (pending, demo-reviewed, rejected).',
                  'Publish new offers linked to ODOP craft designs (requires approved seller verification).',
                  'Update price, stock, and craft evidence summaries with automatic re-verification on material changes.',
                ]}
              />
            }
          />
          <Route
            path="orders"
            element={
              <SellerSectionPlaceholderPage
                title="Orders"
                subtitle="Incoming workshop order items"
                description="Once enabled in the next phase, you will track line items ordered from your craft workshop here."
                plannedCapabilities={[
                  'View item quantities, unit INR pricing, line totals, and order timestamps for your own offers.',
                  'Monitor order status while protecting consumer privacy (no buyer personal contact information is exposed).',
                ]}
              />
            }
          />
        </Route>
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default SellerRoutes
