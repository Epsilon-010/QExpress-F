import type { Role, User, UserUpdate } from '../../shared/api/types.ts'

export interface UserFormValues {
  name: string
  email: string
  password: string
  role: Role
  isActive: boolean
}

export type UserFormMode = 'create' | 'edit'
export type UserFormErrors = Partial<Record<'name' | 'email' | 'password', string>>

// The same limits the backend enforces.
const NAME_MAX = 120
const EMAIL_MAX = 254
const PASSWORD_MIN = 10
const PASSWORD_MAX = 128
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const EMPTY_USER_FORM: UserFormValues = {
  name: '',
  email: '',
  password: '',
  role: 'staff',
  isActive: true,
}

export function userFormValues(user: User): UserFormValues {
  return { name: user.name, email: user.email, password: '', role: user.role, isActive: user.is_active }
}

function nameError(name: string): string | undefined {
  if (name === '') return 'Escribe el nombre'
  if (name.length > NAME_MAX) return `El nombre no puede tener más de ${NAME_MAX} caracteres`
  return undefined
}

function emailError(email: string): string | undefined {
  if (email === '') return 'Escribe el correo'
  if (email.length > EMAIL_MAX) return `El correo no puede tener más de ${EMAIL_MAX} caracteres`
  if (!EMAIL_SHAPE.test(email)) return 'El correo no es válido'
  return undefined
}

function passwordError(password: string, mode: UserFormMode): string | undefined {
  // When editing, an empty password means "keep the current one".
  if (mode === 'edit' && password === '') return undefined
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return `La contraseña debe tener entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres`
  }
  return undefined
}

/** The message for each invalid field; an empty object means the form can be sent. */
export function validateUserForm(values: UserFormValues, mode: UserFormMode): UserFormErrors {
  const errors: UserFormErrors = {}
  const name = nameError(values.name.trim())
  const email = emailError(values.email.trim())
  const password = passwordError(values.password, mode)
  if (name) errors.name = name
  if (email) errors.email = email
  if (password) errors.password = password
  return errors
}

/** The fields of `user` that the form changed. An empty password is never sent. */
export function userChanges(user: User, values: UserFormValues): UserUpdate {
  const changes: UserUpdate = {}
  const name = values.name.trim()
  const email = values.email.trim()
  if (name !== user.name) changes.name = name
  if (email !== user.email) changes.email = email
  if (values.password !== '') changes.password = values.password
  if (values.role !== user.role) changes.role = values.role
  if (values.isActive !== user.is_active) changes.is_active = values.isActive
  return changes
}
