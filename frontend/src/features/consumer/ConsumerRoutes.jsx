import { Route, Routes, useParams } from 'react-router-dom'
import PlaceholderNotice from '../../components/ui/PlaceholderNotice.jsx'
import NotFoundPage from '../../routes/NotFoundPage.jsx'
import ProtectedRoute from '../../routes/ProtectedRoute.jsx'
import HomePage from './pages/HomePage.jsx'
import CraftsCatalogPage from './pages/CraftsCatalogPage.jsx'
import CraftCategoryPage from './pages/CraftCategoryPage.jsx'
import CraftDetailPage from './pages/CraftDetailPage.jsx'

function OfferDetailPlaceholder() {
  const { offerId } = useParams()

  return (
    <PlaceholderNotice
      title="Artisan Offer Detail"
      description={`Viewing offer ${offerId}. Workshop details, pricing, and provenance information will appear here.`}
    />
  )
}

function ConsumerOrdersPlaceholder() {
  return (
    <PlaceholderNotice
      title="My Orders"
      description="Your HeritageSetu craft orders and order details will appear here."
    />
  )
}

export function ConsumerRoutes() {
  return (
    <Routes>
      <Route index element={<HomePage />} />
      <Route path="crafts" element={<CraftsCatalogPage />} />
      <Route path="crafts/category/:craftSlug" element={<CraftCategoryPage />} />
      <Route path="crafts/:designId" element={<CraftDetailPage />} />
      <Route path="offers/:offerId" element={<OfferDetailPlaceholder />} />
      <Route
        element={
          <ProtectedRoute allowedRoles={['consumer']} loginPath="/login" />
        }
      >
        <Route path="orders" element={<ConsumerOrdersPlaceholder />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default ConsumerRoutes
