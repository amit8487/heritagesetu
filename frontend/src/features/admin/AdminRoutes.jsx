import { Route, Routes } from 'react-router-dom'
import { DashboardLayout, PublicLayout } from '../../components/layout'
import PlaceholderNotice from '../../components/ui/PlaceholderNotice.jsx'
import NotFoundPage from '../../routes/NotFoundPage.jsx'
import ProtectedRoute from '../../routes/ProtectedRoute.jsx'
import AdminLoginPage from './AdminLoginPage.jsx'

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Verification Overview', end: true },
]

function AdminDashboardPlaceholder() {
  return (
    <PlaceholderNotice
      title="Admin Portal"
      description="Seller verification and product evidence review queues will be managed here."
    />
  )
}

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
          <Route index element={<AdminDashboardPlaceholder />} />
        </Route>
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default AdminRoutes
