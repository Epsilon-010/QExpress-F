import { Check, type LucideIcon } from 'lucide-react'
import { type FormEvent, type ReactNode, useId, useRef, useState } from 'react'
import { type Choice, ChoiceField } from './ChoiceField.tsx'
import { SelectField, type SelectOption } from './SelectField.tsx'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, ICON_TILE } from './styles.ts'
import { showErrors } from './showErrors.ts'
import { type FieldLook, TextField } from './TextField.tsx'

/** A titled part of a form. The fields that share the same one are drawn together. */
export interface FieldGroup {
  title: string
  Icon: LucideIcon
}

export interface TextFormField<K extends string> extends FieldLook {
  key: K
  label: string
  /** A date and time picker instead of free text. */
  type?: 'datetime-local'
  /** When present, the field is a list of choices instead of an input. */
  options?: readonly SelectOption[]
  /** When present, the field is a row of buttons, for a few choices. */
  choices?: readonly Choice[]
  /** Takes the whole width of the form. */
  wide?: boolean
  group?: FieldGroup
}

interface TextFormProps<K extends string> {
  fields: readonly TextFormField<K>[]
  initialValues: Record<K, string>
  /** Receives the trimmed values; an empty answer means the form can be sent. */
  validate: (values: Record<K, string>) => Partial<Record<K, string>>
  saving: boolean
  /** What the button that sends the form says. */
  submitLabel?: string
  /** Receives the trimmed values, only when they are valid. */
  onSubmit: (values: Record<K, string>) => void
  onCancel: () => void
}

interface Part<K extends string> {
  group: FieldGroup | undefined
  fields: TextFormField<K>[]
}

/** The fields split where their group changes. */
function partsOf<K extends string>(fields: readonly TextFormField<K>[]): Part<K>[] {
  const parts: Part<K>[] = []
  for (const field of fields) {
    const last = parts.at(-1)
    if (last && last.group === field.group) last.fields.push(field)
    else parts.push({ group: field.group, fields: [field] })
  }
  return parts
}

/** A form whose values are all text (typed or chosen), with its Save and Cancel buttons. */
export function TextForm<K extends string>({
  fields,
  initialValues,
  validate,
  saving,
  submitLabel = 'Guardar',
  onSubmit,
  onCancel,
}: TextFormProps<K>) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<Partial<Record<K, string>>>({})
  const formRef = useRef<HTMLFormElement>(null)

  function submit(event: FormEvent) {
    event.preventDefault()
    const trimmed = { ...values }
    for (const { key } of fields) trimmed[key] = values[key].trim()
    const found = validate(trimmed)
    showErrors(formRef.current, () => setErrors(found))
    if (Object.keys(found).length === 0) onSubmit(trimmed)
  }

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-7">
      {partsOf(fields).map((part) => (
        <FormPart key={part.fields[0]?.key} group={part.group}>
          <FieldGrid
            fields={part.fields}
            values={values}
            errors={errors}
            onChange={(key, value) => setValues((current) => ({ ...current, [key]: value }))}
          />
        </FormPart>
      ))}
      <div className="flex flex-wrap gap-3 border-t border-line pt-5">
        <button type="submit" disabled={saving} className={BUTTON_PRIMARY}>
          <Check aria-hidden="true" className="size-4" />
          {saving ? 'Guardando…' : submitLabel}
        </button>
        <button type="button" onClick={onCancel} className={BUTTON_SECONDARY}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

interface FieldGridProps<K extends string> {
  fields: readonly TextFormField<K>[]
  values: Record<K, string>
  errors: Partial<Record<K, string>>
  onChange: (key: K, value: string) => void
}

/** The fields alone, in two columns, for a screen that sends several groups of them together. */
export function FieldGrid<K extends string>({ fields, values, errors, onChange }: FieldGridProps<K>) {
  return (
    <div className="grid items-start gap-x-5 gap-y-5 md:grid-cols-2">
      {fields.map(({ key, label, type, options, choices, wide, group: _group, ...look }) => {
        const field = { label, value: values[key], onChange: (value: string) => onChange(key, value) }
        return (
          <div key={key} className={wide ? 'md:col-span-2' : undefined}>
            {choices ? <ChoiceField {...field} choices={choices} /> : null}
            {options ? <SelectField {...field} options={options} /> : null}
            {choices || options ? null : (
              <TextField {...field} {...look} type={type ?? 'text'} autoComplete="off" error={errors[key]} />
            )}
          </div>
        )
      })}
    </div>
  )
}

function FormPart({ group, children }: { group: FieldGroup | undefined; children: ReactNode }) {
  const id = useId()
  if (!group) return children

  return (
    <fieldset aria-labelledby={id} className="flex min-w-0 flex-col gap-4">
      <div className="flex items-center gap-2.5">
        <span className={`${ICON_TILE} size-8 bg-accent/10 text-accent`}>
          <group.Icon aria-hidden="true" className="size-4.5" />
        </span>
        <span id={id} className="font-semibold">
          {group.title}
        </span>
      </div>
      {children}
    </fieldset>
  )
}
