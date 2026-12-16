import { fc, test } from '@fast-check/vitest'
import { describe, expect, it } from 'vitest'
import type { OrderStatus } from '../../shared/api/types.ts'
import { ORDER_STATUSES } from './orderLabels.ts'
import {
  allowedTargets,
  isClosed,
  moveLabel,
  moveTitle,
  statusChangeBody,
  statusNoteFields,
  takesNotice,
  validateStatusNote,
} from './orderStatusRules.ts'

const anyStatus = fc.constantFrom(...ORDER_STATUSES.map((known) => known.value))

describe('allowed moves of an order', () => {
  it.each<[OrderStatus, OrderStatus[]]>([
    ['received', ['diagnosing', 'awaiting_approval', 'in_progress', 'finished', 'cancelled']],
    ['diagnosing', ['received', 'awaiting_approval', 'in_progress', 'finished', 'cancelled']],
    ['awaiting_approval', ['received', 'diagnosing', 'in_progress', 'finished', 'cancelled']],
    ['in_progress', ['received', 'diagnosing', 'awaiting_approval', 'finished', 'cancelled']],
    ['finished', ['received', 'diagnosing', 'awaiting_approval', 'in_progress', 'delivered', 'cancelled']],
    ['notified', ['delivered', 'cancelled']],
    ['delivered', []],
    ['cancelled', []],
  ])('offers from "%s" exactly the moves the backend takes', (status, targets) => {
    expect(allowedTargets(status)).toEqual(targets)
  })

  test.prop([anyStatus])('never offers the status the order already has', (status) => {
    expect(allowedTargets(status)).not.toContain(status)
  })

  test.prop([anyStatus])('never offers "notified": it is reached by recording a notice', (status) => {
    expect(allowedTargets(status)).not.toContain('notified')
  })

  test.prop([anyStatus])(
    'offers nothing from a closed status and a cancellation from any other',
    (status) => {
      const targets = allowedTargets(status)

      expect(targets.length === 0).toBe(isClosed(status))
      expect(targets.includes('cancelled')).toBe(!isClosed(status))
      expect(new Set(targets).size).toBe(targets.length)
    },
  )

  test.prop([anyStatus])('offers the delivery only once the work is over', (status) => {
    expect(allowedTargets(status).includes('delivered')).toBe(takesNotice(status))
  })

  it.each<[OrderStatus, boolean, boolean]>([
    ['received', false, false],
    ['in_progress', false, false],
    ['finished', false, true],
    ['notified', false, true],
    ['delivered', true, false],
    ['cancelled', true, false],
  ])('knows that "%s" is closed (%s) and takes notices (%s)', (status, closed, notice) => {
    expect(isClosed(status)).toBe(closed)
    expect(takesNotice(status)).toBe(notice)
  })
})

describe('texts of a move', () => {
  it.each<[OrderStatus, string, string]>([
    ['diagnosing', 'Pasar a En diagnóstico', 'Cambiar estado a En diagnóstico'],
    ['finished', 'Pasar a Terminado', 'Cambiar estado a Terminado'],
    ['delivered', 'Entregar', 'Entregar vehículo'],
    ['cancelled', 'Cancelar orden', 'Cancelar orden'],
  ])('names the move to "%s"', (target, label, title) => {
    expect(moveLabel(target)).toBe(label)
    expect(moveTitle(target)).toBe(title)
  })
})

describe('note of a move', () => {
  it('asks for an optional note, and for the reason when cancelling', () => {
    expect(statusNoteFields('finished')).toMatchObject([{ key: 'note', label: 'Nota', optional: true }])
    const [reason] = statusNoteFields('cancelled')
    expect(reason).toMatchObject({ key: 'note', label: 'Motivo de la cancelación' })
    expect(reason?.optional).toBeUndefined()
  })

  it('takes an empty note on a move but not on a cancellation', () => {
    expect(validateStatusNote('delivered', { note: '' })).toEqual({})
    expect(validateStatusNote('cancelled', { note: '' })).toEqual({
      note: 'Escribe el motivo de la cancelación',
    })
    expect(validateStatusNote('cancelled', { note: 'Customer declined' })).toEqual({})
  })

  it.each<OrderStatus>(['finished', 'cancelled'])('takes up to 300 characters on "%s"', (target) => {
    expect(validateStatusNote(target, { note: 'n'.repeat(300) })).toEqual({})
    expect(validateStatusNote(target, { note: 'n'.repeat(301) })).toEqual({
      note: 'No puede tener más de 300 caracteres',
    })
  })

  it('sends the note only when one was written', () => {
    expect(statusChangeBody('finished', { note: '' })).toEqual({ status: 'finished' })
    expect(statusChangeBody('finished', { note: 'Ready' })).toEqual({ status: 'finished', note: 'Ready' })
    expect(statusChangeBody('cancelled', { note: 'Customer declined' })).toEqual({
      status: 'cancelled',
      note: 'Customer declined',
    })
  })
})
