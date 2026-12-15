import type { AuditAction, AuditEntry } from '../../shared/api/types.ts'
import type { SelectOption } from '../../shared/ui/SelectField.tsx'
import { ROLES, roleLabel } from '../auth/roleLabels.ts'
import { DAMAGE_TYPES, DAMAGE_VIEWS } from '../orders/damageRules.ts'
import {
  folioLabel,
  formatMoment,
  NOTICE_CHANNELS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
} from '../orders/orderLabels.ts'
import { formatCents, WORK_KINDS, WORK_STATUSES } from '../orders/workItemRules.ts'

type Change = AuditEntry['changes'][string]
type Value = Change['after']
type Names = Readonly<Record<string, string>>

/** How a field reads: its label and, when the stored value is not what people read, its text. */
interface Field {
  label: string
  read?: (value: NonNullable<Value>, names: Names) => string
}

type Fields = Readonly<Record<string, Field>>

const NO_VALUE = '—'
const PASSWORD = 'password'
const INVENTORY = 'order_inventory'

export const AUDIT_ACTIONS: readonly { value: AuditAction; label: string }[] = [
  { value: 'create', label: 'Alta' },
  { value: 'update', label: 'Modificación' },
  { value: 'status_change', label: 'Cambio de estado' },
  { value: 'assign', label: 'Asignación' },
  { value: 'cancel', label: 'Cancelación' },
  { value: 'delete', label: 'Eliminación' },
]

const asText = (value: NonNullable<Value>) => String(value)
const asYesNo = (value: NonNullable<Value>) => (value === true ? 'Sí' : 'No')
const asMoment = (value: NonNullable<Value>) => formatMoment(String(value))
const asMoney = (value: NonNullable<Value>) => formatCents(Number(value))
const asFolio = (value: NonNullable<Value>) => folioLabel(Number(value))
const asPercent = (value: NonNullable<Value>) => `${Math.round(Number(value) * 100)} %`
const asName = (value: NonNullable<Value>, names: Names) => names[String(value)] ?? String(value)

const labelIn = (options: readonly SelectOption[], value: string) =>
  options.find((known) => known.value === value)?.label ?? value

const oneOf = (options: readonly SelectOption[]) => (value: NonNullable<Value>) =>
  labelIn(options, String(value))

const ROLE_OPTIONS = ROLES.map((role) => ({ value: role, label: roleLabel(role) }))

/** Every kind of record the log keeps, with its fields in the order they are listed. */
const ENTITIES: Readonly<Record<string, { label: string; fields: Fields }>> = {
  service_order: {
    label: 'Orden',
    fields: {
      folio_number: { label: 'Folio', read: asFolio },
      status: { label: 'Estado', read: oneOf(ORDER_STATUSES) },
      note: { label: 'Nota del cambio' },
      customer_id: { label: 'Cliente', read: asName },
      vehicle_id: { label: 'Vehículo', read: asName },
      advisor_id: { label: 'Asesor', read: asName },
      received_at: { label: 'Ingreso', read: asMoment },
      promised_at: { label: 'Entrega prometida', read: asMoment },
      delivered_at: { label: 'Entrega', read: asMoment },
      odometer_km: { label: 'Kilometraje' },
      fuel_level: { label: 'Nivel de gasolina' },
      tower: { label: 'Torre' },
      color_tag: { label: 'Color' },
      notify_phone: { label: 'Teléfono para avisar' },
      payment_method: { label: 'Forma de pago', read: oneOf(PAYMENT_METHODS) },
      notes: { label: 'Notas' },
      tracking_token_created_at: { label: 'Enlace del cliente generado', read: asMoment },
    },
  },
  // Its fields are concepts of the catalog, named by `inventoryField`.
  [INVENTORY]: { label: 'Inventario', fields: {} },
  order_damage_mark: {
    label: 'Daño',
    fields: {
      view: { label: 'Vista', read: oneOf(DAMAGE_VIEWS) },
      damage_type: { label: 'Tipo de daño', read: oneOf(DAMAGE_TYPES) },
      note: { label: 'Nota' },
      x: { label: 'Posición horizontal', read: asPercent },
      y: { label: 'Posición vertical', read: asPercent },
    },
  },
  order_work_item: {
    label: 'Trabajo',
    fields: {
      kind: { label: 'Tipo', read: oneOf(WORK_KINDS) },
      description: { label: 'Descripción' },
      quantity: { label: 'Cantidad' },
      unit_price_cents: { label: 'Precio unitario', read: asMoney },
      status: { label: 'Estado', read: oneOf(WORK_STATUSES) },
      worker_id: { label: 'Trabajador', read: asName },
      cancel_reason: { label: 'Motivo de la cancelación' },
      position: { label: 'Posición' },
    },
  },
  order_notification: {
    label: 'Aviso',
    fields: {
      channel: { label: 'Medio', read: oneOf(NOTICE_CHANNELS) },
      phone: { label: 'Teléfono' },
      notified_at: { label: 'Fecha del aviso', read: asMoment },
      notified_by: { label: 'Avisó', read: asName },
      cancelled_at: { label: 'Fecha de la cancelación', read: asMoment },
      cancel_reason: { label: 'Motivo de la cancelación' },
    },
  },
  payment: {
    label: 'Pago',
    fields: {
      method: { label: 'Forma de pago', read: oneOf(PAYMENT_METHODS) },
      amount_cents: { label: 'Monto', read: asMoney },
      paid_at: { label: 'Fecha del pago', read: asMoment },
      received_by: { label: 'Recibió', read: asName },
      cancelled_at: { label: 'Fecha de la cancelación', read: asMoment },
      cancel_reason: { label: 'Motivo de la cancelación' },
    },
  },
  customer: {
    label: 'Cliente',
    fields: {
      name: { label: 'Nombre' },
      phone: { label: 'Teléfono' },
      address: { label: 'Dirección' },
      postal_code: { label: 'C.P.' },
      rfc: { label: 'RFC' },
    },
  },
  vehicle: {
    label: 'Vehículo',
    fields: {
      customer_id: { label: 'Cliente', read: asName },
      brand: { label: 'Marca' },
      model: { label: 'Modelo' },
      type: { label: 'Tipo' },
      color: { label: 'Color' },
      plates: { label: 'Placas' },
      vin: { label: 'N.º de serie' },
      engine_number: { label: 'N.º de motor' },
    },
  },
  worker: {
    label: 'Trabajador',
    fields: {
      name: { label: 'Nombre' },
      phone: { label: 'Teléfono' },
      specialty: { label: 'Especialidad' },
      is_active: { label: 'Activo', read: asYesNo },
    },
  },
  user: {
    label: 'Usuario',
    fields: {
      name: { label: 'Nombre' },
      email: { label: 'Correo' },
      role: { label: 'Rol', read: oneOf(ROLE_OPTIONS) },
      is_active: { label: 'Activo', read: asYesNo },
      [PASSWORD]: { label: 'Contraseña' },
    },
  },
}

export const ENTITY_OPTIONS: readonly SelectOption[] = Object.entries(ENTITIES).map(([value, { label }]) => ({
  value,
  label,
}))

export function entityLabel(entityType: string): string {
  return labelIn(ENTITY_OPTIONS, entityType)
}

export function actionLabel(action: AuditAction): string {
  return labelIn(AUDIT_ACTIONS, action)
}

/** An inventory is recorded as `<concept id>.present` and `<concept id>.note`. */
function inventoryField(key: string, names: Names): Field {
  const [conceptId = key, part] = key.split('.')
  const concept = names[conceptId] ?? conceptId
  return part === 'note' ? { label: `${concept} (nota)` } : { label: concept, read: asYesNo }
}

function changeLine(
  key: string,
  { label, read = asText }: Field,
  change: Change,
  action: AuditAction,
  names: Names,
) {
  if (key === PASSWORD) return `${label}: no se muestra`
  const text = (value: Value) => (value === null ? NO_VALUE : read(value, names))
  if (action === 'create') return `${label}: ${text(change.after)}`
  if (action === 'delete') return `${label}: ${text(change.before)}`
  return `${label}: ${text(change.before)} → ${text(change.after)}`
}

/**
 * The changes of an entry as people read them, one line per field and in the order of `ENTITIES`.
 * Anything this screen does not know yet is shown as it was stored, after the rest, never hidden.
 */
export function changeLines(
  { entity_type, action, changes }: Pick<AuditEntry, 'entity_type' | 'action' | 'changes'>,
  names: Names,
): readonly { field: string; text: string }[] {
  const fields = ENTITIES[entity_type]?.fields ?? {}
  const order = Object.keys(fields)
  const place = (key: string) => (key in fields ? order.indexOf(key) : order.length)
  const fieldOf = (key: string) =>
    entity_type === INVENTORY ? inventoryField(key, names) : (fields[key] ?? { label: key })

  return Object.entries(changes)
    .toSorted(([one], [other]) => place(one) - place(other))
    .map(([key, change]) => ({ field: key, text: changeLine(key, fieldOf(key), change, action, names) }))
}
