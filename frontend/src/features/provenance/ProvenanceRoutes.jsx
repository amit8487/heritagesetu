import { Route, Routes, useParams } from 'react-router-dom'
import PlaceholderNotice from '../../components/ui/PlaceholderNotice.jsx'
import NotFoundPage from '../../routes/NotFoundPage.jsx'

function ProvenancePlaceholder() {
  const { publicId } = useParams()

  return (
    <PlaceholderNotice
      title="Product Provenance"
      description={`Provenance record for identifier "${publicId}". Seller approval and product evidence review status are displayed separately when available.`}
    />
  )
}

export function ProvenanceRoutes() {
  return (
    <Routes>
      <Route path=":publicId" element={<ProvenancePlaceholder />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default ProvenanceRoutes
