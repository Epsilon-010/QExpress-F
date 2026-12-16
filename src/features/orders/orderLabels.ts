import {
  ArrowLeftRight,
  Banknote,
  CreditCard,
  Ellipsis,
  type LucideIcon,
  MessageCircle,
  PhoneCall,
} from 'lucide-react'
import type { NoticeChannel, OrderStatus, PaymentMethod } from '../../shared/api/types.ts'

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

/** The ways the workshop tells the customer that the vehicle is ready. */
export const NOTICE_CHANNELS: readonly { value: NoticeChannel; label: string; Icon: LucideIcon }[] = [
  { value: 'call', label: 'Llamada', Icon: PhoneCall },
  { value: 'message', label: 'Mensaje', Icon: MessageCircle },
]

export function channelLabel(channel: NoticeChannel): string {
  return NOTICE_CHANNELS.find((known) => known.value === channel)?.label ?? channel
}

/** The ways of paying of the "Forma de pago" block of the paper order. */
export const PAYMENT_METHODS: readonly { value: PaymentMethod; label: string; Icon: LucideIcon }[] = [
  { value: 'cash', label: 'Efectivo', Icon: Banknote },
  { value: 'card', label: 'Tarjeta', Icon: CreditCard },
  { value: 'transfer', label: 'Transferencia', Icon: ArrowLeftRight },
  { value: 'other', label: 'Otro', Icon: Ellipsis },
]

export function paymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHODS.find((known) => known.value === method)?.label ?? method
}

const MOMENT_FORMAT = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' })

/** A stored date and time in the time zone of the browser; a dash when there is none. */
export function formatMoment(moment: string | null): string {
  return moment === null ? '—' : MOMENT_FORMAT.format(new Date(moment))
}

/** The value of a `datetime-local` input as the backend takes it: the same moment with its time zone. */
export function typedMoment(local: string): string {
  return new Date(local).toISOString()
}
