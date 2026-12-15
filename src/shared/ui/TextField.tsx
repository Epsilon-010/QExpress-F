import { useId } from 'react'
import { ERROR_TEXT, FIELD_LABEL, INPUT } from './styles.ts'

interface TextFieldProps {
  label: string
  type: 'text' | 'email' | 'password' | 'datetime-local'
  value: string
  onChange: (value: string) => void
  autoComplete: string
  hint?: string | undefined
  error?: string | undefined
}

/** A labelled input. Its hint and its error are announced as the description of the input. */
export function TextField({ label, type, value, onChange, autoComplete, hint, error }: TextFieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ')

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={FIELD_LABEL}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        onChange={(event) => onChange(event.target.value)}
        className={INPUT}
      />
      {hint ? (
        <p id={hintId} className="text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className={ERROR_TEXT}>
          {error}
        </p>
      ) : null}
    </div>
  )
}
