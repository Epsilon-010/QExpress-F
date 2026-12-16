import { Check, Lock, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { type FormEvent, useRef, useState } from 'react'
import type { Role } from '../../shared/api/types.ts'
import { type Choice, ChoiceField } from '../../shared/ui/ChoiceField.tsx'
import { showErrors } from '../../shared/ui/showErrors.ts'
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from '../../shared/ui/styles.ts'
import { TextField } from '../../shared/ui/TextField.tsx'
import { ROLES, roleLabel } from '../auth/roleLabels.ts'
import {
  type UserFormErrors,
  type UserFormMode,
  type UserFormValues,
  validateUserForm,
} from './userFormRules.ts'

interface UserFormProps {
  mode: UserFormMode
  initialValues: UserFormValues
  saving: boolean
  onSubmit: (values: UserFormValues) => void
  onCancel: () => void
}

const ROLE_CHOICES: readonly Choice[] = ROLES.map((role) => ({
  value: role,
  label: roleLabel(role),
  ...(role === 'admin'
    ? { Icon: ShieldCheck, detail: 'Todo, también usuarios y bitácora.' }
    : { Icon: UserRound, detail: 'Clientes, vehículos y órdenes.' }),
}))

const isRole = (value: string): value is Role => ROLES.some((role) => role === value)

export function UserForm({ mode, initialValues, saving, onSubmit, onCancel }: UserFormProps) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<UserFormErrors>({})

  const formRef = useRef<HTMLFormElement>(null)

  const set = (change: Partial<UserFormValues>) => setValues((current) => ({ ...current, ...change }))

  function submit(event: FormEvent) {
    event.preventDefault()
    const found = validateUserForm(values, mode)
    showErrors(formRef.current, () => setErrors(found))
    if (Object.keys(found).length === 0) onSubmit(values)
  }

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-6">
      <div className="grid items-start gap-5 md:grid-cols-2">
        <TextField
          label="Nombre"
          example="Nombre completo"
          Icon={UserRound}
          type="text"
          value={values.name}
          onChange={(name) => set({ name })}
          autoComplete="off"
          error={errors.name}
        />
        <TextField
          label="Correo"
          example="correo@ejemplo.com"
          Icon={Mail}
          type="email"
          value={values.email}
          onChange={(email) => set({ email })}
          autoComplete="off"
          error={errors.email}
        />
        <TextField
          label={mode === 'create' ? 'Contraseña' : 'Nueva contraseña (opcional)'}
          type="password"
          value={values.password}
          onChange={(password) => set({ password })}
          autoComplete="new-password"
          Icon={Lock}
          example={mode === 'create' ? 'Entre 10 y 128 caracteres' : undefined}
          hint={mode === 'edit' ? 'Déjala vacía para no cambiarla.' : undefined}
          error={errors.password}
        />
        <ChoiceField
          label="Rol"
          value={values.role}
          onChange={(value) => {
            if (isRole(value)) set({ role: value })
          }}
          choices={ROLE_CHOICES}
        />
        {mode === 'edit' ? (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-canvas px-4 text-sm font-medium">
            <input
              type="checkbox"
              className="size-4.5"
              checked={values.isActive}
              onChange={(event) => set({ isActive: event.target.checked })}
            />
            Activo
          </label>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-3 border-t border-line pt-5">
        <button type="submit" disabled={saving} className={BUTTON_PRIMARY}>
          <Check aria-hidden="true" className="size-4" />
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" onClick={onCancel} className={BUTTON_SECONDARY}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
