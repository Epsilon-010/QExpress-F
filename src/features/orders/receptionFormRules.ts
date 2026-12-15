import type { FuelLevel, Order, OrderUpdate, PaymentMethod } from '../../shared/api/types.ts'
import { maxLengthError, onlyErrors, phoneError } from '../../shared/ui/fieldRules.ts'
import type { TextFormField } from '../../shared/ui/TextForm.tsx'
import { PAYMENT_METHODS, typedMoment } from './orderLabels.ts'

type ReceptionField =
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

/** The marks of the fuel gauge on the paper order; the empty one means it was not written down. */
const FUEL_CHOICES: readonly (FuelLevel | '')[] = ['', '1/4', '1/2', '3/4', '1/1']

const NOT_WRITTEN = 'Sin registrar'

/** The agreed way of paying; the empty one means it was not written down. */
const PAYMENT_CHOICES: readonly { value: PaymentMethod | ''; label: string }[] = [
  { value: '', label: NOT_WRITTEN },
  ...PAYMENT_METHODS,
]

export const RECEPTION_FIELDS: readonly TextFormField<ReceptionField>[] = [
  { key: 'promised_at', label: 'Entrega prometida', type: 'datetime-local', hint: 'Opcional.' },
  { key: 'odometer_km', label: 'Kilometraje', hint: 'Opcional. Solo números.' },
  {
    key: 'fuel_level',
    label: 'Nivel de gasolina',
    options: FUEL_CHOICES.map((level) => ({ value: level, label: level === '' ? NOT_WRITTEN : level })),
  },
  { key: 'tower', label: 'Torre', hint: 'Opcional.' },
  { key: 'color_tag', label: 'Color', hint: 'Opcional.' },
  { key: 'notify_phone', label: 'Teléfono para avisar', hint: 'Opcional.' },
  { key: 'payment_method', label: 'Forma de pago', options: PAYMENT_CHOICES },
  { key: 'notes', label: 'Notas', hint: 'Opcional.' },
]

export const EMPTY_RECEPTION_FORM: ReceptionFormValues = {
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

/**
 * `stored` holds the values the order already has: the backend lets the promised date and the
 * odometer change but not go back to empty.
 */
export function validateReceptionForm(
  values: ReceptionFormValues,
  stored: ReceptionFormValues = EMPTY_RECEPTION_FORM,
) {
  return onlyErrors({
    promised_at:
      stored.promised_at !== '' && values.promised_at === ''
        ? 'La entrega prometida no se puede quitar'
        : undefined,
    odometer_km: odometerError(values.odometer_km, stored.odometer_km !== ''),
    fuel_level: undefined,
    tower: maxLengthError(values.tower, TOWER_MAX),
    color_tag: maxLengthError(values.color_tag, COLOR_TAG_MAX),
    notify_phone: phoneError(values.notify_phone, false),
    payment_method: undefined,
    notes: maxLengthError(values.notes, NOTES_MAX),
  })
}

/** The typed fields as the backend takes them: the date with its time zone, the odometer as a number and the choices as their values. */
export function receptionBody(typed: Partial<ReceptionFormValues>): OrderUpdate {
  const { promised_at, odometer_km, fuel_level, payment_method, ...text } = typed
  const body: OrderUpdate = { ...text }
  if (promised_at !== undefined) body.promised_at = typedMoment(promised_at)
  if (odometer_km !== undefined) body.odometer_km = Number(odometer_km)
  const level = FUEL_CHOICES.find((choice) => choice === fuel_level)
  if (level !== undefined) body.fuel_level = level
  const method = PAYMENT_CHOICES.find((choice) => choice.value === payment_method)
  if (method !== undefined) body.payment_method = method.value
  return body
}
