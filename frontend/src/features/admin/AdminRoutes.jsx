import { Route, Routes } from 'react-router-dom'
import { DashboardLayout, PublicLayout } from '../../components/layout'
import NotFoundPage from '../../routes/NotFoundPage.jsx'
import ProtectedRoute from '../../routes/ProtectedRoute.jsx'
import AdminDashboardPage from './AdminDashboardPage.jsx'
import AdminLoginPage from './AdminLoginPage.jsx'
import OfferReviewQueue from './OfferReviewQueue.jsx'
import SellerReviewQueue from './SellerReviewQueue.jsx'

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Verification Overview', end: true },
  { to: '/admin/sellers', label: 'Seller Queue' },
  { to: '/admin/offers', label: 'Offer Evidence Queue' },
]

export function AdminRoutes() {
  return (
    <Routes>
      <Route path="login" element={<AdminLoginPage />} />

      <Route
        element={
          <ProtectedRoute
            allowedRoles={['admin']}
            loginPath="/admin/login"
          />
        }
      >
        <Route
          element={
            <DashboardLayout
              portalName="Admin Portal"
              portalEyebrow="HeritageSetu"
              navItems={ADMIN_NAV_ITEMS}
              accountLabel="Admin Account"
              accountRole="Administrator account"
              logoutPath="/admin/login"
            />
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="sellers" element={<SellerReviewQueue />} />
          <Route path="offers" element={<OfferReviewQueue />} />
        </Route>
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default AdminRoutes
