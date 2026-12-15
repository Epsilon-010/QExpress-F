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
  [
    'The customer is notified once the work is finished',
    'El aviso al cliente se registra cuando el trabajo está terminado',
  ],
  [
    'The notice date is outside the stay of the vehicle',
    'La fecha del aviso debe estar entre el ingreso del vehículo y este momento',
  ],
  ['This order already has the most notices allowed', 'Esta orden ya tiene el máximo de avisos'],
  ['A cancelled order takes no payments', 'Una orden cancelada no recibe pagos'],
  ['The payment date cannot be in the future', 'La fecha del pago no puede ser futura'],
  ['This order already has the most payments allowed', 'Esta orden ya tiene el máximo de pagos'],
  ['Payment not found', 'Pago no encontrado'],
  ['That payment is already cancelled', 'Ese pago ya está cancelado'],
  [
    'An order with unfinished work cannot be delivered',
    'No se puede entregar una orden con trabajos sin terminar',
  ],
  ['Notice not found', 'Aviso no encontrado'],
  ['That notice is already cancelled', 'Ese aviso ya está cancelado'],
  [
    'That payment request was already used with other data',
    'Ese pago ya se envió con otros datos. Revisa los pagos de la orden antes de registrarlo de nuevo.',
  ],
  ['The payment is more than what is owed', 'El pago es mayor a lo que se debe'],
  [
    'The payment date cannot be more than 30 days before the reception',
    'La fecha de un pago no puede ser más de 30 días anterior al ingreso',
  ],
  ['That vehicle already has an open order', 'Ese vehículo ya tiene una orden abierta'],
  [
    'The owner of a vehicle with an open order cannot change',
    'No se puede cambiar el dueño de un vehículo con una orden abierta',
  ],
  ['The reception date cannot be in the future', 'La fecha de ingreso no puede ser futura'],
  [
    'The reception date cannot be after the first change of status',
    'La fecha de ingreso no puede ser posterior al primer cambio de estado',
  ],
  [
    'The reception date cannot be after the first notice to the customer',
    'La fecha de ingreso no puede ser posterior al primer aviso al cliente',
  ],
  ['The system is busy; try again in a moment', 'El sistema está ocupado. Intenta de nuevo en un momento.'],
  ['The request is too large', 'La información enviada es demasiado grande'],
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
