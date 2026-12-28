import { Route, Routes } from 'react-router-dom'
import { PublicLayout } from '../components/layout'
import DesignSystemPreview from '../components/ui/DesignSystemPreview.jsx'
import AdminRoutes from '../features/admin/AdminRoutes.jsx'
import { LoginPage, RegisterPage } from '../features/auth/AuthRoutes.jsx'
import ConsumerRoutes from '../features/consumer/ConsumerRoutes.jsx'
import GuideRoutes from '../features/guide/GuideRoutes.jsx'
import ProvenanceRoutes from '../features/provenance/ProvenanceRoutes.jsx'
import SellerRoutes from '../features/seller/SellerRoutes.jsx'
import UnauthorizedPage from './UnauthorizedPage.jsx'

function AppRoutes() {
  return (
    <Routes>
      <Route path="/seller/*" element={<SellerRoutes />} />
      <Route path="/admin/*" element={<AdminRoutes />} />

      <Route element={<PublicLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/guide/*" element={<GuideRoutes />} />
        <Route path="/verify/*" element={<ProvenanceRoutes />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
        <Route path="/design-system" element={<DesignSystemPreview />} />
        <Route path="/*" element={<ConsumerRoutes />} />
      </Route>
    </Routes>
  )
}

export default AppRoutes
