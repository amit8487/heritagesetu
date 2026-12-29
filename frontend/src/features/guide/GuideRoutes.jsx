import { Route, Routes } from 'react-router-dom'
import NotFoundPage from '../../routes/NotFoundPage.jsx'
import CulturalGuidePage from './pages/CulturalGuidePage.jsx'

export function GuideRoutes() {
  return (
    <Routes>
      <Route index element={<CulturalGuidePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default GuideRoutes
