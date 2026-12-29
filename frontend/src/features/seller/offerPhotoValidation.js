export const MAX_OFFER_PHOTOS = 6
export const MAX_OFFER_PHOTO_BYTES = 5 * 1024 * 1024

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i

export function validateOfferPhotoFile(file) {
  if (!file) return 'No file selected.'
  const mimeType = (file.type || '').toLowerCase()
  const typeOk = mimeType
    ? ALLOWED_MIME_TYPES.has(mimeType)
    : ALLOWED_EXTENSIONS.test(file.name || '')

  if (!typeOk) {
    return `"${file.name || 'Selected file'}" is unsupported. Upload JPEG, PNG, or WebP images only.`
  }
  if (file.size <= 0) {
    return `"${file.name || 'Selected file'}" is empty.`
  }
  if (file.size > MAX_OFFER_PHOTO_BYTES) {
    return `"${file.name || 'Selected file'}" exceeds the 5 MB per-photo limit.`
  }
  return null
}
