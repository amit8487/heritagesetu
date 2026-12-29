import { Route, Routes } from 'react-router-dom'
import NotFoundPage from '../../routes/NotFoundPage.jsx'
import ProvenancePage from './ProvenancePage.jsx'

export function ProvenanceRoutes() {
  return (
    <Routes>
      <Route index element={<ProvenancePage />} />
      <Route path=":publicId" element={<ProvenancePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default ProvenanceRoutes
