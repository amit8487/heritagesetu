import styles from './EmptyState.module.css'

function DefaultCraftEmblem() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 3L21 12L12 21L3 12L12 3Z"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <circle cx="12" cy="12" r="2.25" fill="#BB9655" />
    </svg>
  )
}

export function EmptyState({
  title = 'Nothing available yet',
  description,
  icon,
  action,
  compact = false,
  className = '',
}) {
  return (
    <div
      className={[
        styles.container,
        compact ? styles.compact : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className={styles.emblem} aria-hidden="true">
        {icon || <DefaultCraftEmblem />}
      </div>
      <h2 className={styles.title}>{title}</h2>
      {description ? <p className={styles.description}>{description}</p> : null}
      {action ? <div className={styles.actions}>{action}</div> : null}
    </div>
  )
}

export default EmptyState
