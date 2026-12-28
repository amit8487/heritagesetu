import styles from './Card.module.css'

export function Card({
  as: Component = 'section',
  accent = 'none',
  padding = 'md',
  elevated = false,
  interactive = false,
  className = '',
  children,
  ...rest
}) {
  const accentClass = styles[`accent-${accent}`] || styles['accent-none']
  const paddingClass = styles[`pad-${padding}`] || styles['pad-md']
  const classes = [
    styles.card,
    accentClass,
    paddingClass,
    elevated ? styles.elevated : '',
    interactive ? styles.interactive : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Component className={classes} {...rest}>
      {children}
    </Component>
  )
}

export function CardHeader({
  title,
  subtitle,
  action,
  headingAs: Heading = 'h2',
  headingId,
  className = '',
  children,
}) {
  if (children) {
    return (
      <div className={[styles.header, className].filter(Boolean).join(' ')}>
        {children}
      </div>
    )
  }

  return (
    <div className={[styles.header, className].filter(Boolean).join(' ')}>
      <div className={styles.headerText}>
        {title ? (
          <Heading id={headingId} className={styles.title}>
            {title}
          </Heading>
        ) : null}
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      {action ? <div className={styles.headerAction}>{action}</div> : null}
    </div>
  )
}

export function CardBody({ className = '', children }) {
  return (
    <div className={[styles.body, className].filter(Boolean).join(' ')}>
      {children}
    </div>
  )
}

export function CardFooter({ className = '', children }) {
  return (
    <div className={[styles.footer, className].filter(Boolean).join(' ')}>
      {children}
    </div>
  )
}

export default Card
