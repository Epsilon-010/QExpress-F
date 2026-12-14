import { type FormEvent, useState } from 'react'
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from './styles.ts'
import { TextField } from './TextField.tsx'

export interface TextFormField<K extends string> {
  key: K
  label: string
  hint?: string
}

interface TextFormProps<K extends string> {
  fields: readonly TextFormField<K>[]
  initialValues: Record<K, string>
  /** Receives the trimmed values; an empty answer means the form can be sent. */
  validate: (values: Record<K, string>) => Partial<Record<K, string>>
  saving: boolean
  /** Receives the trimmed values, only when they are valid. */
  onSubmit: (values: Record<K, string>) => void
  onCancel: () => void
}

/** A form made only of text fields, with its Save and Cancel buttons. */
export function TextForm<K extends string>({
  fields,
  initialValues,
  validate,
  saving,
  onSubmit,
  onCancel,
}: TextFormProps<K>) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<Partial<Record<K, string>>>({})

  function submit(event: FormEvent) {
    event.preventDefault()
    const trimmed = { ...values }
    for (const { key } of fields) trimmed[key] = values[key].trim()
    const found = validate(trimmed)
    setErrors(found)
    if (Object.keys(found).length === 0) onSubmit(trimmed)
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {fields.map(({ key, label, hint }) => (
        <TextField
          key={key}
          label={label}
          type="text"
          value={values[key]}
          onChange={(value) => setValues((current) => ({ ...current, [key]: value }))}
          autoComplete="off"
          hint={hint}
          error={errors[key]}
        />
      ))}
      <div className="flex gap-3">
        <button type="submit" disabled={saving} className={BUTTON_PRIMARY}>
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" onClick={onCancel} className={BUTTON_SECONDARY}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
