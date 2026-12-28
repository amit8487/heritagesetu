import { Button } from './Button'
import styles from './ErrorState.module.css'

export function ErrorState({
  title = 'Unable to load content',
  message = 'Please try again in a moment.',
  onRetry,
  retryLabel = 'Try again',
  action,
  compact = false,
  className = '',
}) {
  return (
    <div
      role="alert"
      className={[
        styles.container,
        compact ? styles.compact : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className={styles.header}>
        <span className={styles.icon} aria-hidden="true">
          !
        </span>
        <h2 className={styles.title}>{title}</h2>
      </div>

      {message ? <p className={styles.message}>{message}</p> : null}

      {onRetry || action ? (
        <div className={styles.actions}>
          {onRetry ? (
            <Button variant="outline" size="sm" onClick={onRetry}>
              {retryLabel}
            </Button>
          ) : null}
          {action}
        </div>
      ) : null}
    </div>
  )
}

export default ErrorState
