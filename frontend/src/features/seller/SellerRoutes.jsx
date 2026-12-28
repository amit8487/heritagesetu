import { Route, Routes } from 'react-router-dom'
import { DashboardLayout, PublicLayout } from '../../components/layout'
import PlaceholderNotice from '../../components/ui/PlaceholderNotice.jsx'
import NotFoundPage from '../../routes/NotFoundPage.jsx'
import ProtectedRoute from '../../routes/ProtectedRoute.jsx'
import SellerLoginPage from './SellerLoginPage.jsx'
import SellerRegisterPage from './SellerRegisterPage.jsx'

const SELLER_NAV_ITEMS = [
  { to: '/seller', label: 'Seller Overview', end: true },
]

function SellerDashboardPlaceholder() {
  return (
    <PlaceholderNotice
      title="Seller Portal"
      description="Workshop profile, craft offer listings, and order fulfillment tools will appear here."
    />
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
        <Route
          element={
            <DashboardLayout
              portalName="Seller Portal"
              portalEyebrow="HeritageSetu"
              navItems={SELLER_NAV_ITEMS}
              accountLabel="Seller Account"
              accountRole="Seller account"
              logoutPath="/seller/login"
            />
          }
        >
          <Route index element={<SellerDashboardPlaceholder />} />
        </Route>
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default SellerRoutes
