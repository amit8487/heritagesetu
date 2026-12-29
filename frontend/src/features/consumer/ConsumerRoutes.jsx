import { Route, Routes } from 'react-router-dom'
import NotFoundPage from '../../routes/NotFoundPage.jsx'
import ProtectedRoute from '../../routes/ProtectedRoute.jsx'
import HomePage from './pages/HomePage.jsx'
import CraftsCatalogPage from './pages/CraftsCatalogPage.jsx'
import CraftCategoryPage from './pages/CraftCategoryPage.jsx'
import CraftDetailPage from './pages/CraftDetailPage.jsx'
import OfferDetailPage from './pages/OfferDetailPage.jsx'
import OrdersPage from './pages/OrdersPage.jsx'
import OrderDetailPage from './pages/OrderDetailPage.jsx'

export function ConsumerRoutes() {
  return (
    <Routes>
      <Route index element={<HomePage />} />
      <Route path="crafts" element={<CraftsCatalogPage />} />
      <Route path="crafts/category/:craftSlug" element={<CraftCategoryPage />} />
      <Route path="crafts/:designId" element={<CraftDetailPage />} />
      <Route path="offers/:offerId" element={<OfferDetailPage />} />
      <Route
        element={
          <ProtectedRoute allowedRoles={['consumer']} loginPath="/login" />
        }
      >
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/:orderId" element={<OrderDetailPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default ConsumerRoutes
