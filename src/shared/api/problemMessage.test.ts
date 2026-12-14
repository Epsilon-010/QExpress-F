import { fc, test } from '@fast-check/vitest'
import { describe, expect, it } from 'vitest'
import { GENERIC_ERROR_MESSAGE, problemMessage } from './problemMessage.ts'

const KNOWN: [detail: string, message: string][] = [
  ['That email is already in use', 'Ese correo ya está en uso'],
  ['There must be at least one active admin', 'Debe existir al menos un administrador activo'],
  [
    'This user has recorded activity; deactivate it instead',
    'Este usuario tiene actividad registrada; desactívalo en su lugar',
  ],
  ['You do not have permission to do this', 'No tienes permiso para hacer esto'],
  ['User not found', 'Usuario no encontrado'],
  ['You cannot delete your own account', 'No puedes eliminar tu propia cuenta'],
  ['Worker not found', 'Trabajador no encontrado'],
  ['Customer not found', 'Cliente no encontrado'],
  ['Vehicle not found', 'Vehículo no encontrado'],
  ['That serial number is already registered', 'Ese número de serie ya está registrado'],
]

const problemWith = (detail: unknown) => ({ type: 'about:blank', title: 'Error', status: 409, detail })

describe('problemMessage', () => {
  it.each(KNOWN)('translates "%s"', (detail, message) => {
    expect(problemMessage(problemWith(detail))).toBe(message)
  })

  it('uses the generic message as its fallback text', () => {
    expect(GENERIC_ERROR_MESSAGE).toBe('Ocurrió un error. Intenta de nuevo.')
  })

  test.prop([fc.string()])('falls back to the generic message for any unknown detail', (detail) => {
    fc.pre(!KNOWN.some(([known]) => known === detail))

    expect(problemMessage(problemWith(detail))).toBe(GENERIC_ERROR_MESSAGE)
  })

  test.prop([fc.anything()])(
    'falls back to the generic message for anything that is not a problem',
    (error) => {
      expect(problemMessage(error)).toBe(GENERIC_ERROR_MESSAGE)
    },
  )

  test.prop([fc.anything()])('falls back to the generic message when the detail is not text', (detail) => {
    fc.pre(typeof detail !== 'string')

    expect(problemMessage(problemWith(detail))).toBe(GENERIC_ERROR_MESSAGE)
  })

  it.each(['toString', 'constructor', '__proto__'])(
    'does not treat the object key "%s" as known',
    (detail) => {
      expect(problemMessage(problemWith(detail))).toBe(GENERIC_ERROR_MESSAGE)
    },
  )
})
