import type { OrderStatus, OrderStatusChange } from '../../shared/api/types.ts'
import { maxLengthError, onlyErrors, requiredError } from '../../shared/ui/fieldRules.ts'
import type { TextFormField } from '../../shared/ui/TextForm.tsx'
import { statusLabel } from './orderLabels.ts'

/** The statuses of a vehicle that is being worked on: the order moves freely among them, forward or back. */
const WORKSHOP_STATUSES: readonly OrderStatus[] = [
  'received',
  'diagnosing',
  'awaiting_approval',
  'in_progress',
  'finished',
]

// The same limit the backend enforces.
const NOTE_MAX = 300

/** A delivered or cancelled order is closed: the backend refuses every move on it. */
export function isClosed(status: OrderStatus): boolean {
  return status === 'delivered' || status === 'cancelled'
}

/** The work is over: the customer can be told and the vehicle handed back. */
export function takesNotice(status: OrderStatus): boolean {
  return status === 'finished' || status === 'notified'
}

/** From the end of the work on, what is owed is known; before that a payment is an advance. */
export function hasFinalPrice(status: OrderStatus): boolean {
  return takesNotice(status) || status === 'delivered'
}

/**
 * The statuses the backend lets an order be moved to from `status`, in the order they are offered.
 * `notified` is never one of them: an order gets there when a notice is recorded.
 */
export function allowedTargets(status: OrderStatus): readonly OrderStatus[] {
  if (isClosed(status)) return []
  const targets = WORKSHOP_STATUSES.includes(status)
    ? WORKSHOP_STATUSES.filter((target) => target !== status)
    : []
  if (takesNotice(status)) targets.push('delivered')
  targets.push('cancelled')
  return targets
}

/** The text of the button that starts a move. */
export function moveLabel(target: OrderStatus): string {
  if (target === 'delivered') return 'Entregar'
  if (target === 'cancelled') return 'Cancelar orden'
  return `Pasar a ${statusLabel(target)}`
}

/** The title of the form that confirms a move. */
export function moveTitle(target: OrderStatus): string {
  if (target === 'delivered') return 'Entregar vehículo'
  if (target === 'cancelled') return 'Cancelar orden'
  return `Cambiar estado a ${statusLabel(target)}`
}

export type StatusNoteValues = Record<'note', string>

export const EMPTY_STATUS_NOTE: StatusNoteValues = { note: '' }

/** Any move may carry a note; on a cancellation the note is the reason, and it is required. */
export function statusNoteFields(target: OrderStatus): readonly TextFormField<'note'>[] {
  return target === 'cancelled'
    ? [{ key: 'note', label: 'Motivo de la cancelación', multiline: true, wide: true }]
    : [{ key: 'note', label: 'Nota', multiline: true, optional: true, wide: true }]
}

export function validateStatusNote(target: OrderStatus, values: StatusNoteValues) {
  return onlyErrors({
    note:
      target === 'cancelled'
        ? requiredError(values.note, NOTE_MAX, 'Escribe el motivo de la cancelación')
        : maxLengthError(values.note, NOTE_MAX),
  })
}

/** The move as the backend takes it; the note is sent only when one was written. */
export function statusChangeBody(target: OrderStatus, { note }: StatusNoteValues): OrderStatusChange {
  return note === '' ? { status: target } : { status: target, note }
}
