import { useState } from 'react'
import styles from './PasswordField.module.css'
import { TextField } from './TextField'

export function PasswordField({
  disabled = false,
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false)

  return (
    <TextField
      type={showPassword ? 'text' : 'password'}
      disabled={disabled}
      endAdornment={
        <button
          type="button"
          className={styles.toggleButton}
          aria-pressed={showPassword}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          disabled={disabled}
          onClick={() => setShowPassword((prev) => !prev)}
        >
          {showPassword ? 'Hide' : 'Show'}
        </button>
      }
      {...props}
    />
  )
}

export default PasswordField
