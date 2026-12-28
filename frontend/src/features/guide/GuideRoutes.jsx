import { Route, Routes } from 'react-router-dom'
import PlaceholderNotice from '../../components/ui/PlaceholderNotice.jsx'
import NotFoundPage from '../../routes/NotFoundPage.jsx'

function GuidePlaceholder() {
  return (
    <PlaceholderNotice
      title="Cultural Heritage Guide"
      description="Ask questions about Uttar Pradesh craft traditions, GI sources, and live artisan offerings."
    />
  )
}

export function GuideRoutes() {
  return (
    <Routes>
      <Route index element={<GuidePlaceholder />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default GuideRoutes
