import { describe, expect, it } from 'vitest'
import type { Order } from '../../shared/api/types.ts'
import { notification1, order1, staff1 } from '../../test/fixtures.ts'
import {
  EMPTY_RECEPTION_FORM,
  NEW_RECEPTION_FIELDS,
  RECEPTION_FIELDS,
  receptionBody,
  receptionFormValues,
  validateReceptionForm,
} from './receptionFormRules.ts'

const at = (local: string) => new Date(local).toISOString()
const NOW = Date.parse(at('2026-12-20T12:00'))

/** Received on the 10th, with seconds no `datetime-local` input shows. */
const received: Order = {
  ...order1,
  received_at: at('2026-12-10T09:00:40'),
  promised_at: at('2026-12-18T18:00'),
}

const movedAt = (local: string): Order['status_history'][number] => ({
  id: local,
  from_status: 'received',
  to_status: 'finished',
  changed_at: at(local),
  changed_by: staff1.id,
  changed_by_name: staff1.name,
  note: null,
})

const errorsOf = (order: Order, received_at: string) =>
  validateReceptionForm({ ...receptionFormValues(order), received_at }, order, NOW)

describe('reception date', () => {
  it('is the first field; only a new order takes it empty, as now', () => {
    expect(RECEPTION_FIELDS[0]).toMatchObject({
      key: 'received_at',
      label: 'Ingreso',
      type: 'datetime-local',
    })
    expect(NEW_RECEPTION_FIELDS[0]).toEqual({
      ...RECEPTION_FIELDS[0],
      hint: 'Vacía significa ahora.',
      optional: true,
    })
    expect(NEW_RECEPTION_FIELDS.slice(1)).toEqual(RECEPTION_FIELDS.slice(1))
    expect(validateReceptionForm(EMPTY_RECEPTION_FORM)).toEqual({})
  })

  it('is sent with its time zone', () => {
    expect(receptionBody({ received_at: '2026-12-10T08:30' })).toEqual({
      received_at: at('2026-12-10T08:30'),
    })
  })

  it('cannot be removed from an order', () => {
    expect(errorsOf(received, '')).toEqual({ received_at: 'La fecha de ingreso no se puede quitar' })
  })

  it('cannot be in the future', () => {
    const message = { received_at: 'La fecha de ingreso no puede ser futura' }
    const open = { ...received, promised_at: null }

    expect(errorsOf(open, '2026-12-20T12:00')).toEqual({})
    expect(errorsOf(open, '2026-12-20T12:01')).toEqual(message)
    expect(
      validateReceptionForm({ ...EMPTY_RECEPTION_FORM, received_at: '2026-12-20T12:01' }, null, NOW),
    ).toEqual(message)
  })

  it('cannot be after the promised date', () => {
    const message = { promised_at: 'La entrega prometida no puede ser anterior al ingreso' }

    expect(errorsOf(received, '2026-12-18T18:00')).toEqual({})
    expect(errorsOf(received, '2026-12-18T18:01')).toEqual(message)
    expect(
      validateReceptionForm(
        { ...EMPTY_RECEPTION_FORM, received_at: '2026-12-10T10:00', promised_at: '2026-12-10T09:00' },
        null,
        NOW,
      ),
    ).toEqual(message)
  })

  it('cannot be after the first change of status; the reception itself is not one', () => {
    const moved = {
      ...received,
      status_history: [...received.status_history, movedAt('2026-12-14T10:00'), movedAt('2026-12-12T10:00')],
    }

    expect(errorsOf(received, '2026-12-17T10:00')).toEqual({})
    expect(errorsOf(moved, '2026-12-12T10:00')).toEqual({})
    expect(errorsOf(moved, '2026-12-12T10:01')).toEqual({
      received_at: 'La fecha de ingreso no puede ser posterior al primer cambio de estado',
    })
  })

  it('cannot be after the first notice that was not cancelled', () => {
    const notice = { ...notification1, notified_at: at('2026-12-13T10:00') }
    const cancelled = { ...notice, cancelled_at: at('2026-12-13T11:00'), cancel_reason: 'Wrong phone' }

    expect(errorsOf({ ...received, notifications: [notice] }, '2026-12-13T10:00')).toEqual({})
    expect(errorsOf({ ...received, notifications: [notice] }, '2026-12-13T10:01')).toEqual({
      received_at: 'La fecha de ingreso no puede ser posterior al primer aviso al cliente',
    })
    expect(errorsOf({ ...received, notifications: [cancelled] }, '2026-12-13T10:01')).toEqual({})
  })

  it('is not questioned while it stays as it was', () => {
    // Stored by a clock ahead of this one: nothing to correct unless the person changes it.
    const ahead: Order = { ...received, received_at: at('2026-12-20T12:30:40'), promised_at: null }

    expect(validateReceptionForm(receptionFormValues(ahead), ahead, NOW)).toEqual({})
  })
})
