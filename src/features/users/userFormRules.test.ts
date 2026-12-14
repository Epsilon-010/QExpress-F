import { fc, test } from '@fast-check/vitest'
import { describe, expect, it } from 'vitest'
import { staff1 } from '../../test/fixtures.ts'
import { type UserFormValues, userChanges, userFormValues, validateUserForm } from './userFormRules.ts'

const valid: UserFormValues = {
  name: 'Staff 1',
  email: 'staff1@example.com',
  password: 'password-123',
  role: 'staff',
  isActive: true,
}

const validName = fc.string({ minLength: 1, maxLength: 120 }).filter((name) => name.trim().length > 0)
const validPassword = fc.string({ minLength: 10, maxLength: 128 })
const wrongLengthPassword = fc.oneof(
  fc.string({ minLength: 1, maxLength: 9 }),
  fc.string({ minLength: 129, maxLength: 200 }),
)

describe('validateUserForm', () => {
  test.prop([validName, validPassword])(
    'accepts any name and password inside the limits',
    (name, password) => {
      expect(validateUserForm({ ...valid, name, password }, 'create')).toEqual({})
    },
  )

  test.prop([fc.stringMatching(/^\s*$/)])('asks for a name when it is empty or blank', (name) => {
    expect(validateUserForm({ ...valid, name }, 'create')).toEqual({ name: 'Escribe el nombre' })
  })

  test.prop([fc.string({ minLength: 121, maxLength: 200 }).filter((name) => name.trim().length > 120)])(
    'rejects a name longer than 120 characters',
    (name) => {
      expect(validateUserForm({ ...valid, name }, 'create')).toEqual({
        name: 'El nombre no puede tener más de 120 caracteres',
      })
    },
  )

  it('accepts a name of exactly 120 characters and rejects 121', () => {
    expect(validateUserForm({ ...valid, name: 'a'.repeat(120) }, 'create')).toEqual({})
    expect(validateUserForm({ ...valid, name: 'a'.repeat(121) }, 'create')).toHaveProperty('name')
  })

  it('asks for an email when it is empty', () => {
    expect(validateUserForm({ ...valid, email: '  ' }, 'create')).toEqual({ email: 'Escribe el correo' })
  })

  it.each(['staff1', 'staff1@', '@example.com', 'staff 1@example.com', 'staff1@example'])(
    'rejects the malformed email "%s"',
    (email) => {
      expect(validateUserForm({ ...valid, email }, 'create')).toEqual({ email: 'El correo no es válido' })
    },
  )

  it('accepts an email of exactly 254 characters and rejects 255', () => {
    const domain = '@example.com'
    const email = (length: number) => 'a'.repeat(length - domain.length) + domain

    expect(validateUserForm({ ...valid, email: email(254) }, 'create')).toEqual({})
    expect(validateUserForm({ ...valid, email: email(255) }, 'create')).toEqual({
      email: 'El correo no puede tener más de 254 caracteres',
    })
  })

  test.prop([wrongLengthPassword, fc.constantFrom('create' as const, 'edit' as const)])(
    'rejects a password shorter than 10 or longer than 128 characters',
    (password, mode) => {
      expect(validateUserForm({ ...valid, password }, mode)).toEqual({
        password: 'La contraseña debe tener entre 10 y 128 caracteres',
      })
    },
  )

  it('accepts passwords of exactly 10 and 128 characters', () => {
    expect(validateUserForm({ ...valid, password: 'p'.repeat(10) }, 'create')).toEqual({})
    expect(validateUserForm({ ...valid, password: 'p'.repeat(128) }, 'create')).toEqual({})
  })

  it('requires a password to create a user', () => {
    expect(validateUserForm({ ...valid, password: '' }, 'create')).toEqual({
      password: 'La contraseña debe tener entre 10 y 128 caracteres',
    })
  })

  it('accepts an empty password when editing', () => {
    expect(validateUserForm({ ...valid, password: '' }, 'edit')).toEqual({})
  })

  it('reports every invalid field at once', () => {
    expect(
      Object.keys(validateUserForm({ ...valid, name: '', email: '', password: 'short' }, 'create')),
    ).toEqual(['name', 'email', 'password'])
  })
})

describe('userChanges', () => {
  it('is empty when nothing changed', () => {
    expect(userChanges(staff1, userFormValues(staff1))).toEqual({})
  })

  test.prop([fc.string()])('never includes an empty password and always includes a typed one', (password) => {
    const changes = userChanges(staff1, { ...userFormValues(staff1), password })

    expect(changes).toEqual(password === '' ? {} : { password })
  })

  it('includes only the fields that changed, trimmed', () => {
    const changes = userChanges(staff1, {
      name: '  Staff 2 ',
      email: staff1.email,
      password: '',
      role: 'admin',
      isActive: false,
    })

    expect(changes).toEqual({ name: 'Staff 2', role: 'admin', is_active: false })
  })

  it('includes a changed email, trimmed', () => {
    const changes = userChanges(staff1, { ...userFormValues(staff1), email: ' staff2@example.com ' })

    expect(changes).toEqual({ email: 'staff2@example.com' })
  })
})

describe('userFormValues', () => {
  it('starts an edit from the stored user with an empty password', () => {
    expect(userFormValues(staff1)).toEqual({
      name: 'Staff 1',
      email: 'staff1@example.com',
      password: '',
      role: 'staff',
      isActive: true,
    })
  })
})
