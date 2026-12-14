import { type FormEvent, useId, useState } from 'react'
import type { Role } from '../../shared/api/types.ts'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, FIELD_LABEL, INPUT } from '../../shared/ui/styles.ts'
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

const isRole = (value: string): value is Role => ROLES.some((role) => role === value)

export function UserForm({ mode, initialValues, saving, onSubmit, onCancel }: UserFormProps) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<UserFormErrors>({})
  const roleId = useId()

  const set = (change: Partial<UserFormValues>) => setValues((current) => ({ ...current, ...change }))

  function submit(event: FormEvent) {
    event.preventDefault()
    const found = validateUserForm(values, mode)
    setErrors(found)
    if (Object.keys(found).length === 0) onSubmit(values)
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField
        label="Nombre"
        type="text"
        value={values.name}
        onChange={(name) => set({ name })}
        autoComplete="off"
        error={errors.name}
      />
      <TextField
        label="Correo"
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
        hint={mode === 'edit' ? 'Déjala vacía para no cambiarla.' : undefined}
        error={errors.password}
      />
      <div className="flex flex-col gap-1">
        <label htmlFor={roleId} className={FIELD_LABEL}>
          Rol
        </label>
        <select
          id={roleId}
          value={values.role}
          onChange={(event) => {
            if (isRole(event.target.value)) set({ role: event.target.value })
          }}
          className={INPUT}
        >
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {roleLabel(role)}
            </option>
          ))}
        </select>
      </div>
      {mode === 'edit' ? (
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={values.isActive}
            onChange={(event) => set({ isActive: event.target.checked })}
          />
          Activo
        </label>
      ) : null}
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
