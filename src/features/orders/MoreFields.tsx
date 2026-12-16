import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { ROW_BUTTON } from '../../shared/ui/styles.ts'
import { FieldGrid, type TextFormField } from '../../shared/ui/TextForm.tsx'

interface MoreFieldsProps<K extends string> {
  /** What the button that shows and hides them says. */
  label: string
  fields: readonly TextFormField<K>[]
  values: Record<K, string>
  errors: Partial<Record<K, string>>
  onChange: (key: K, value: string) => void
}

/** The fields that are seldom filled in, out of sight until asked for or until one of them is wrong. */
export function MoreFields<K extends string>({ label, fields, ...form }: MoreFieldsProps<K>) {
  const id = useId()
  const [opened, setOpened] = useState(false)
  const open = opened || fields.some((field) => form.errors[field.key])

  return (
    <div className="flex flex-col items-start gap-5">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpened(!open)}
        className={ROW_BUTTON}
      >
        <ChevronDown
          aria-hidden="true"
          className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`}
        />
        {label}
      </button>
      <div id={id} hidden={!open} className="w-full">
        {open ? <FieldGrid fields={fields} {...form} /> : null}
      </div>
    </div>
  )
}
