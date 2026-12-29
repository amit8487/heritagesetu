import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getEditorialCraftContextMedia } from '../utils/editorialMedia.js'
import styles from './CraftDesignCard.module.css'

export function CraftDesignCard({
  design,
  index = 0,
  variant = 'grid',
  headingAs: Heading = 'h2',
  ctaLabel = 'View Details',
  className = '',
}) {
  const [imageFailed, setImageFailed] = useState(false)
  const editorialMedia = getEditorialCraftContextMedia(design, index)
  const hasBackendImage = Boolean(design?.image_url) && !imageFailed
  const imageSrc = hasBackendImage ? design.image_url : editorialMedia.src
  const displayTitle = design?.design_title || design?.craft_name || ''
  const craftCategory = design?.craft_category || ''
  const showCategoryAlongsideDistrict =
    Boolean(craftCategory) &&
    craftCategory.toLowerCase() !== displayTitle.toLowerCase()

  const imageAlt = hasBackendImage
    ? `${displayTitle}${design.district ? ` from ${design.district}` : ''}`
    : editorialMedia.alt

  const isLead = variant === 'lead'
  const eyebrowText = [
    design?.district,
    showCategoryAlongsideDistrict ? craftCategory : '',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <Link
      to={`/crafts/${design.design_id}`}
      className={[styles.card, isLead ? styles.cardLead : '', className]
        .filter(Boolean)
        .join(' ')}
    >
      <div className={styles.media}>
        <img
          src={imageSrc}
          alt={imageAlt}
          className={styles.image}
          loading="lazy"
          decoding="async"
          style={
            !hasBackendImage && editorialMedia.objectPosition
              ? { objectPosition: editorialMedia.objectPosition }
              : undefined
          }
          onError={() => {
            if (!imageFailed) setImageFailed(true)
          }}
        />
        {!hasBackendImage ? (
          <span className={styles.contextTag}>Representative craft imagery</span>
        ) : null}
      </div>

      <div className={styles.body}>
        <div>
          {eyebrowText ? (
            <div className={styles.metaRow}>
              <p className={styles.district}>{eyebrowText}</p>
            </div>
          ) : null}

          <Heading className={styles.title}>{displayTitle}</Heading>

          {design.description ? (
            <p className={styles.description}>{design.description}</p>
          ) : null}
        </div>

        <span className={styles.actionRow}>{ctaLabel} →</span>
      </div>
    </Link>
  )
}

export default CraftDesignCard
