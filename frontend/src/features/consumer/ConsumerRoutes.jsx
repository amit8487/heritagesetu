import { Link, Route, Routes, useParams } from 'react-router-dom'
import { Button, Card, CardBody, CardHeader } from '../../components/ui'
import PlaceholderNotice from '../../components/ui/PlaceholderNotice.jsx'
import NotFoundPage from '../../routes/NotFoundPage.jsx'
import ProtectedRoute from '../../routes/ProtectedRoute.jsx'

function HomePlaceholder() {
  return (
    <Card as="section" accent="gold" aria-labelledby="home-heading">
      <CardHeader
        headingAs="h1"
        headingId="home-heading"
        title="HeritageSetu"
        subtitle="Regional crafts from approved sellers across Uttar Pradesh"
      />
      <CardBody>
        <p>
          Explore curated craft traditions, compare listings from approved
          sellers, and read documented cultural heritage sources.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--hs-space-3)' }}>
          <Button as={Link} to="/crafts" variant="primary" size="sm">
            Explore Crafts
          </Button>
          <Button as={Link} to="/guide" variant="outline" size="sm">
            Open Cultural Guide
          </Button>
        </div>
      </CardBody>
    </Card>
  )
}

function CraftsCatalogPlaceholder() {
  return (
    <PlaceholderNotice
      title="Explore Crafts"
      description="Browse regional ODOP craft designs and compare offers from approved artisan workshops."
    />
  )
}

function CraftDetailPlaceholder() {
  const { designId } = useParams()

  return (
    <PlaceholderNotice
      title="Craft Design Detail"
      description={`Viewing craft design ${designId}. Cultural history and available artisan offers will appear here.`}
    />
  )
}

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
      <Route index element={<HomePlaceholder />} />
      <Route path="crafts" element={<CraftsCatalogPlaceholder />} />
      <Route path="crafts/:designId" element={<CraftDetailPlaceholder />} />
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
