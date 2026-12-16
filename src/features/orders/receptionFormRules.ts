import { CalendarClock, Gauge, Hash, Phone, Tag } from 'lucide-react'
import type { FuelLevel, Order, OrderUpdate, PaymentMethod } from '../../shared/api/types.ts'
import { maxLengthError, onlyErrors, phoneError } from '../../shared/ui/fieldRules.ts'
import type { Choice } from '../../shared/ui/ChoiceField.tsx'
import type { FieldGroup, TextFormField } from '../../shared/ui/TextForm.tsx'
import { firstNotice } from './noticeRules.ts'
import { PAYMENT_METHODS, typedMoment } from './orderLabels.ts'

type ReceptionField =
  | 'received_at'
  | 'promised_at'
  | 'odometer_km'
  | 'fuel_level'
  | 'tower'
  | 'color_tag'
  | 'notify_phone'
  | 'payment_method'
  | 'notes'
export type ReceptionFormValues = Record<ReceptionField, string>

// The same limits the backend enforces.
const ODOMETER_SHAPE = /^[0-9]{1,7}$/
const TOWER_MAX = 20
const COLOR_TAG_MAX = 20
const NOTES_MAX = 2000

const NOT_WRITTEN = 'Sin registrar'

/** The marks of the fuel gauge on the paper order; the empty one means it was not written down. */
const FUEL_CHOICES: readonly (Choice & { value: FuelLevel | '' })[] = [
  { value: '', label: NOT_WRITTEN },
  { value: '1/4', label: '1/4', level: 0.25 },
  { value: '1/2', label: '1/2', level: 0.5 },
  { value: '3/4', label: '3/4', level: 0.75 },
  { value: '1/1', label: '1/1', level: 1 },
]

/** The agreed way of paying; the empty one means it was not written down. */
const PAYMENT_CHOICES: readonly (Choice & { value: PaymentMethod | '' })[] = [
  { value: '', label: NOT_WRITTEN },
  ...PAYMENT_METHODS,
]

const DATES: FieldGroup = { title: 'Fechas', Icon: CalendarClock }
const ARRIVAL: FieldGroup = { title: 'Cómo llega el vehículo', Icon: Gauge }
const CONTACT: FieldGroup = { title: 'Aviso y pago', Icon: Phone }

const RECEIVED_AT: TextFormField<ReceptionField> = {
  key: 'received_at',
  label: 'Ingreso',
  type: 'datetime-local',
  group: DATES,
}

const OTHER_FIELDS: readonly TextFormField<ReceptionField>[] = [
  {
    key: 'promised_at',
    label: 'Entrega prometida',
    type: 'datetime-local',
    hint: 'Cuándo se le dijo al cliente que estará listo.',
    optional: true,
    group: DATES,
  },
  { key: 'fuel_level', label: 'Nivel de gasolina', choices: FUEL_CHOICES, wide: true, group: ARRIVAL },
  {
    key: 'odometer_km',
    label: 'Kilometraje',
    example: 'Solo números',
    Icon: Gauge,
    suffix: 'km',
    inputMode: 'numeric',
    optional: true,
    wide: true,
    group: ARRIVAL,
  },
  {
    key: 'tower',
    label: 'Torre',
    hint: 'La casilla TORRE de la hoja.',
    Icon: Hash,
    optional: true,
    group: ARRIVAL,
  },
  {
    key: 'color_tag',
    label: 'Color',
    hint: 'La casilla COLOR de la hoja.',
    Icon: Tag,
    optional: true,
    group: ARRIVAL,
  },
  { key: 'payment_method', label: 'Forma de pago', choices: PAYMENT_CHOICES, wide: true, group: CONTACT },
  {
    key: 'notify_phone',
    label: 'Teléfono para avisar',
    example: '10 dígitos',
    Icon: Phone,
    inputMode: 'tel',
    optional: true,
    wide: true,
    group: CONTACT,
  },
  {
    key: 'notes',
    label: 'Notas',
    example: 'Lo que pide el cliente o lo que haya que recordar',
    multiline: true,
    optional: true,
    wide: true,
    group: CONTACT,
  },
]

/** The fields of an order that exists: its reception date can be corrected, not removed. */
export const RECEPTION_FIELDS = [RECEIVED_AT, ...OTHER_FIELDS]

/** The fields of a new order. Without a reception date the backend dates it, with its own clock. */
export const NEW_RECEPTION_FIELDS = [
  { ...RECEIVED_AT, optional: true, hint: 'Vacía significa ahora.' },
  ...OTHER_FIELDS,
]

export const EMPTY_RECEPTION_FORM: ReceptionFormValues = {
  received_at: '',
  promised_at: '',
  odometer_km: '',
  fuel_level: '',
  tower: '',
  color_tag: '',
  notify_phone: '',
  payment_method: '',
  notes: '',
}

const twoDigits = (value: number) => String(value).padStart(2, '0')

/** A stored moment as the value of a `datetime-local` input: local time, to the minute. */
function localInputValue(moment: string): string {
  const date = new Date(moment)
  const day = `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`
  return `${day}T${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`
}

export function receptionFormValues(order: Order): ReceptionFormValues {
  return {
    received_at: localInputValue(order.received_at),
    promised_at: order.promised_at === null ? '' : localInputValue(order.promised_at),
    odometer_km: order.odometer_km === null ? '' : String(order.odometer_km),
    fuel_level: order.fuel_level ?? '',
    tower: order.tower ?? '',
    color_tag: order.color_tag ?? '',
    notify_phone: order.notify_phone ?? '',
    payment_method: order.payment_method ?? '',
    notes: order.notes ?? '',
  }
}

function odometerError(value: string, wasSet: boolean): string | undefined {
  if (value === '') return wasSet ? 'El kilometraje no se puede quitar' : undefined
  return ODOMETER_SHAPE.test(value)
    ? undefined
    : 'El kilometraje debe ser un número entero de hasta 7 dígitos'
}

/** A reception date that was written or changed: never in the future nor after what was recorded later. */
function receivedError(value: string, order: Order | null, now: number): string | undefined {
  if (value === '') return order === null ? undefined : 'La fecha de ingreso no se puede quitar'
  const received = Date.parse(value)
  if (received > now) return 'La fecha de ingreso no puede ser futura'
  // The first step of the timeline is the reception itself: it has no previous status.
  if (
    order?.status_history.some((step) => step.from_status !== null && Date.parse(step.changed_at) < received)
  ) {
    return 'La fecha de ingreso no puede ser posterior al primer cambio de estado'
  }
  const notice = firstNotice(order?.notifications ?? [])
  return notice && Date.parse(notice.notified_at) < received
    ? 'La fecha de ingreso no puede ser posterior al primer aviso al cliente'
    : undefined
}

function promisedError(
  { promised_at, received_at }: ReceptionFormValues,
  wasSet: boolean,
): string | undefined {
  if (promised_at === '') return wasSet ? 'La entrega prometida no se puede quitar' : undefined
  return received_at !== '' && Date.parse(promised_at) < Date.parse(received_at)
    ? 'La entrega prometida no puede ser anterior al ingreso'
    : undefined
}

/**
 * `order` is the one being edited, or null for a new one: the backend lets its dates and its odometer
 * change but not go back to empty, and does not question a reception date that stays as it was.
 */
export function validateReceptionForm(
  values: ReceptionFormValues,
  order: Order | null = null,
  now: number = Date.now(),
) {
  const stored = order === null ? EMPTY_RECEPTION_FORM : receptionFormValues(order)
  return onlyErrors({
    received_at:
      values.received_at === stored.received_at ? undefined : receivedError(values.received_at, order, now),
    promised_at: promisedError(values, stored.promised_at !== ''),
    odometer_km: odometerError(values.odometer_km, stored.odometer_km !== ''),
    fuel_level: undefined,
    tower: maxLengthError(values.tower, TOWER_MAX),
    color_tag: maxLengthError(values.color_tag, COLOR_TAG_MAX),
    notify_phone: phoneError(values.notify_phone, false),
    payment_method: undefined,
    notes: maxLengthError(values.notes, NOTES_MAX),
  })
}

/** The typed fields as the backend takes them: the dates with their time zone, the odometer as a number and the choices as their values. */
export function receptionBody(typed: Partial<ReceptionFormValues>): OrderUpdate {
  const { received_at, promised_at, odometer_km, fuel_level, payment_method, ...text } = typed
  const body: OrderUpdate = { ...text }
  if (received_at !== undefined) body.received_at = typedMoment(received_at)
  if (promised_at !== undefined) body.promised_at = typedMoment(promised_at)
  if (odometer_km !== undefined) body.odometer_km = Number(odometer_km)
  const level = FUEL_CHOICES.find((choice) => choice.value === fuel_level)?.value
  if (level !== undefined) body.fuel_level = level
  const method = PAYMENT_CHOICES.find((choice) => choice.value === payment_method)
  if (method !== undefined) body.payment_method = method.value
  return body
}
