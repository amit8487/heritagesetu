import styles from './Button.module.css'

export function Button({
  as: Component = 'button',
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  loadingText,
  disabled = false,
  fullWidth = false,
  className = '',
  ...rest
}) {
  const isNativeButton = Component === 'button'
  const isDisabled = disabled || loading
  const variantClass = styles[variant] || styles.primary
  const sizeClass = styles[size] || styles.md
  const classes = [
    styles.button,
    variantClass,
    sizeClass,
    fullWidth ? styles.fullWidth : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Component
      type={isNativeButton ? type : undefined}
      className={classes}
      disabled={isNativeButton ? isDisabled : undefined}
      aria-disabled={!isNativeButton && isDisabled ? true : undefined}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className={styles.spinner} aria-hidden="true" /> : null}
      <span>{loading && loadingText ? loadingText : children}</span>
    </Component>
  )
}

export default Button
