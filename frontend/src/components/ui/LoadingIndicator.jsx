import styles from './LoadingIndicator.module.css'

export function LoadingIndicator({
  label = 'Loading…',
  size = 'md',
  inline = false,
  hideLabel = false,
  className = '',
}) {
  const sizeClass = styles[size] || styles.md
  const classes = [styles.wrapper, inline ? styles.inline : '', className]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes} role="status" aria-live="polite">
      <span
        className={[styles.spinner, sizeClass].join(' ')}
        aria-hidden="true"
      />
      <span className={hideLabel ? 'sr-only' : styles.label}>{label}</span>
    </div>
  )
}

export default LoadingIndicator
