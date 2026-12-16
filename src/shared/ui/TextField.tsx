import { CircleAlert, Eye, EyeOff, type LucideIcon } from 'lucide-react'
import { type HTMLInputTypeAttribute, useId, useState } from 'react'
import { DateTimePicker } from './DateTimePicker.tsx'
import { ERROR_TEXT, FIELD_LABEL, INPUT } from './styles.ts'

/** How a field looks and helps to be filled in; none of it changes the value. */
export interface FieldLook {
  hint?: string | undefined
  /** Says next to the label that the field can stay empty. */
  optional?: boolean | undefined
  /** What to write, shown inside the field while it is empty. */
  example?: string | undefined
  Icon?: LucideIcon | undefined
  /** The unit of the value, shown inside the field: before it or after it. */
  prefix?: string | undefined
  suffix?: string | undefined
  /** The keyboard a phone opens. */
  inputMode?: 'numeric' | 'decimal' | 'tel' | undefined
  /** A taller field, for long texts. */
  multiline?: boolean | undefined
}

interface TextFieldProps extends FieldLook {
  label: string
  type: 'text' | 'email' | 'password' | 'datetime-local'
  value: string
  onChange: (value: string) => void
  autoComplete: string
  error?: string | undefined
}

/** A labelled input. Its hint and its error are announced as the description of the input. */
export function TextField({
  label,
  type,
  value,
  onChange,
  autoComplete,
  hint,
  error,
  optional = false,
  example,
  Icon,
  prefix,
  suffix,
  inputMode,
  multiline = false,
}: TextFieldProps) {
  const id = useId()
  const [revealed, setRevealed] = useState(false)
  const optionalId = `${id}-optional`
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [optional ? optionalId : null, hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(' ')
  const isPassword = type === 'password'
  const shownType: HTMLInputTypeAttribute = isPassword && revealed ? 'text' : type
  const control = {
    id,
    value,
    autoComplete,
    inputMode,
    placeholder: example,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy || undefined,
    className: `${INPUT} ${Icon || prefix ? 'pl-11' : ''} ${suffix || isPassword ? 'pr-12' : ''}`,
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className={FIELD_LABEL}>
          {label}
        </label>
        {optional ? <OptionalTag id={optionalId} /> : null}
      </div>
      <div className="relative">
        {Icon ? (
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute top-3.5 left-3.5 size-4.5 text-ink-muted"
          />
        ) : null}
        {prefix ? (
          <span aria-hidden="true" className="absolute top-2.5 left-4 font-medium text-ink-muted">
            {prefix}
          </span>
        ) : null}
        {type === 'datetime-local' ? (
          <DateTimePicker
            id={id}
            label={label}
            value={value}
            onChange={onChange}
            optional={optional}
            invalid={error !== undefined}
            describedBy={describedBy || undefined}
          />
        ) : null}
        {type !== 'datetime-local' && multiline ? (
          <textarea {...control} rows={3} onChange={(event) => onChange(event.target.value)} />
        ) : null}
        {type === 'datetime-local' || multiline ? null : (
          <input {...control} type={shownType} onChange={(event) => onChange(event.target.value)} />
        )}
        {suffix ? (
          <span aria-hidden="true" className="absolute top-2.5 right-4 text-ink-muted">
            {suffix}
          </span>
        ) : null}
        {isPassword ? (
          <button
            type="button"
            aria-label={revealed ? 'Ocultar lo escrito' : 'Mostrar lo escrito'}
            onClick={() => setRevealed(!revealed)}
            className="absolute top-1 right-1 flex size-9 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:text-ink"
          >
            {revealed ? (
              <EyeOff aria-hidden="true" className="size-4.5" />
            ) : (
              <Eye aria-hidden="true" className="size-4.5" />
            )}
          </button>
        ) : null}
      </div>
      {hint ? (
        <p id={hintId} className="text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className={`${ERROR_TEXT} flex gap-1.5`}>
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** The full stop is only for screen readers, which read the hint right after. */
function OptionalTag({ id }: { id: string }) {
  return (
    <span id={id} className="text-xs text-ink-muted">
      Opcional<span className="sr-only">.</span>
    </span>
  )
}
