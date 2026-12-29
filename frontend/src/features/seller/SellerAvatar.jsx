import { useState } from 'react'
import { getSellerInitials } from './sellerApi.js'
import styles from './SellerAvatar.module.css'

export function SellerAvatar({
  name = '',
  email = '',
  imageUrl = null,
  size = 'lg',
  ring = false,
  alt,
  className = '',
}) {
  const [failedUrl, setFailedUrl] = useState(null)
  const showImage = Boolean(imageUrl) && failedUrl !== imageUrl
  const initials = getSellerInitials(name, email)

  const classes = [
    styles.avatar,
    styles[size] || styles.lg,
    ring ? styles.ring : '',
    showImage ? styles.hasImage : styles.initialsFallback,
    className,
  ]
    .filter(Boolean)
    .join(' ')

  if (showImage) {
    return (
      <span className={classes}>
        <img
          src={imageUrl}
          alt={alt ?? `${name || 'Seller'} profile photo`}
          className={styles.image}
          onError={() => setFailedUrl(imageUrl)}
        />
      </span>
    )
  }

  return (
    <span className={classes} aria-hidden={alt ? undefined : 'true'} aria-label={alt}>
      {initials}
    </span>
  )
}

export default SellerAvatar
