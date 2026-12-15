import type { OrderStatus } from '../../shared/api/types.ts'

/** The series letter printed before the folio number on the paper order. */
const FOLIO_SERIES = 'G'

export function folioLabel(folioNumber: number): string {
  return `${FOLIO_SERIES}-${folioNumber}`
}

/** Every status of an order, in the order a vehicle goes through them, with the name the staff reads. */
export const ORDER_STATUSES: readonly { value: OrderStatus; label: string }[] = [
  { value: 'received', label: 'Recibido' },
  { value: 'diagnosing', label: 'En diagnóstico' },
  { value: 'awaiting_approval', label: 'Esperando autorización' },
  { value: 'in_progress', label: 'En reparación' },
  { value: 'finished', label: 'Terminado' },
  { value: 'notified', label: 'Cliente avisado' },
  { value: 'delivered', label: 'Entregado' },
  { value: 'cancelled', label: 'Cancelada' },
]

export function statusLabel(status: OrderStatus): string {
  return ORDER_STATUSES.find((known) => known.value === status)?.label ?? status
}

const MOMENT_FORMAT = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' })

/** A stored date and time in the time zone of the browser; a dash when there is none. */
export function formatMoment(moment: string | null): string {
  return moment === null ? '—' : MOMENT_FORMAT.format(new Date(moment))
}
