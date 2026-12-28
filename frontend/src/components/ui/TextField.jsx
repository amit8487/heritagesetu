import { useId } from 'react'
import styles from './TextField.module.css'

export function TextField({
  id,
  label,
  name,
  type = 'text',
  value,
  defaultValue,
  onChange,
  onBlur,
  placeholder,
  autoComplete,
  hint,
  error,
  required = false,
  disabled = false,
  readOnly = false,
  multiline = false,
  rows = 4,
  hideLabel = false,
  endAdornment,
  className = '',
  inputClassName = '',
  ...rest
}) {
  const generatedId = useId()
  const fieldId = id || generatedId
  const hintId = hint ? `${fieldId}-hint` : undefined
  const errorId = error ? `${fieldId}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  const controlClasses = [
    styles.control,
    multiline ? styles.textarea : '',
    endAdornment && !multiline ? styles.withEndAdornment : '',
    error ? styles.hasError : '',
    inputClassName,
  ]
    .filter(Boolean)
    .join(' ')

  const ControlTag = multiline ? 'textarea' : 'input'

  const controlElement = (
    <ControlTag
      id={fieldId}
      name={name}
      type={multiline ? undefined : type}
      rows={multiline ? rows : undefined}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      onBlur={onBlur}
      placeholder={placeholder}
      autoComplete={autoComplete}
      required={required}
      disabled={disabled}
      readOnly={readOnly}
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={describedBy}
      className={controlClasses}
      {...rest}
    />
  )

  return (
    <div className={[styles.field, className].filter(Boolean).join(' ')}>
      <label
        htmlFor={fieldId}
        className={hideLabel ? 'sr-only' : styles.label}
      >
        <span>{label}</span>
        {required ? (
          <span className={styles.requiredMark} aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      {endAdornment && !multiline ? (
        <div className={styles.inputWrapper}>
          {controlElement}
          <div className={styles.endAdornment}>{endAdornment}</div>
        </div>
      ) : (
        controlElement
      )}

      {hint ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}

      {error ? (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export default TextField
