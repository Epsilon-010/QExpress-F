import { ChevronDown } from 'lucide-react'
import { useId } from 'react'
import { FIELD_LABEL, INPUT } from './styles.ts'

export interface SelectOption {
  value: string
  label: string
}

interface SelectFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: readonly SelectOption[]
}

/** A labelled list of choices. */
export function SelectField({ label, value, onChange, options }: SelectFieldProps) {
  const id = useId()

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={FIELD_LABEL}>
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`${INPUT} w-full appearance-none pr-10`}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-ink-muted"
        />
      </div>
    </div>
  )
}
