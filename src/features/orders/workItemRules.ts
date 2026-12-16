import { Cog, Hash, type LucideIcon, Store, Wrench } from 'lucide-react'
import type {
  Worker,
  WorkItem,
  WorkItemCreate,
  WorkItemUpdate,
  WorkKind,
  WorkStatus,
} from '../../shared/api/types.ts'
import { onlyErrors, requiredError } from '../../shared/ui/fieldRules.ts'
import type { SelectOption } from '../../shared/ui/SelectField.tsx'
import type { TextFormField } from '../../shared/ui/TextForm.tsx'

/** The kinds of work, each one a total of the paper order: M.O., Ref. and T.O.T. */
export const WORK_KINDS: readonly { value: WorkKind; label: string; Icon: LucideIcon }[] = [
  { value: 'labor', label: 'Mano de obra', Icon: Wrench },
  { value: 'part', label: 'Refacción', Icon: Cog },
  { value: 'outsourced', label: 'Otro taller', Icon: Store },
]

export const WORK_STATUSES: readonly { value: WorkStatus; label: string }[] = [
  { value: 'pending', label: 'Pendiente' },
  { value: 'in_progress', label: 'En proceso' },
  { value: 'done', label: 'Terminado' },
  { value: 'cancelled', label: 'Cancelado' },
]

export function kindLabel(kind: WorkKind): string {
  return WORK_KINDS.find((known) => known.value === kind)?.label ?? kind
}

export function workStatusLabel(status: WorkStatus): string {
  return WORK_STATUSES.find((known) => known.value === status)?.label ?? status
}

/** Work still to be done: only then can its data be edited, and the vehicle is not delivered while there is any. */
export function isUnfinished(status: WorkStatus): boolean {
  return status === 'pending' || status === 'in_progress'
}

// The same limits the backend enforces.
const DESCRIPTION_MAX = 300
const REASON_MAX = 300
const QUANTITY_SHAPE = /^[0-9]{1,4}$/
const PRICE_MAX_CENTS = 99_999_999
/** Whole pesos, then optionally a point and one or two decimals. */
const PRICE_SHAPE = /^([0-9]{1,6})(?:\.([0-9]{1,2}))?$/

const PESOS = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })

/** Stored cents as the money the staff reads, for example `$1,250.50`. */
export function formatCents(cents: number): string {
  return PESOS.format(cents / 100)
}

/** Stored cents as the text of the price field, for example `1250.50`. */
export function priceText(cents: number): string {
  return `${Math.trunc(cents / 100)}.${String(cents % 100).padStart(2, '0')}`
}

/**
 * Typed money in whole cents, or null when it does not have the `shape` (the pesos, then optionally
 * the decimals) or is over `maxCents`. The pesos and the decimals are read as two whole numbers, so
 * no fraction is ever multiplied.
 */
export function parseCents(text: string, shape: RegExp, maxCents: number): number | null {
  const match = shape.exec(text)
  if (!match) return null
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return cents > maxCents ? null : cents
}

/** The typed price in whole cents, or null when it is not a price the backend takes. */
export function parsePrice(text: string): number | null {
  return parseCents(text, PRICE_SHAPE, PRICE_MAX_CENTS)
}

type WorkItemField = 'kind' | 'description' | 'quantity' | 'unit_price' | 'worker_id'
export type WorkItemFormValues = Record<WorkItemField, string>

export const NEW_WORK_ITEM_FORM: WorkItemFormValues = {
  kind: 'labor',
  description: '',
  quantity: '1',
  unit_price: '',
  worker_id: '',
}

export function workItemFormValues(item: WorkItem): WorkItemFormValues {
  return {
    kind: item.kind,
    description: item.description,
    quantity: String(item.quantity),
    unit_price: priceText(item.unit_price_cents),
    worker_id: item.worker_id ?? '',
  }
}

/**
 * The fields of the form. Only active workers can be assigned; the worker an item already has
 * stays as a choice when it was deactivated later, so opening the form does not take it off.
 */
export function workItemFields(
  activeWorkers: readonly Worker[],
  item: WorkItem | null,
): readonly TextFormField<WorkItemField>[] {
  const workers: SelectOption[] = [
    { value: '', label: 'Sin asignar' },
    ...activeWorkers.map((worker) => ({ value: worker.id, label: worker.name })),
  ]
  if (item?.worker_id && !activeWorkers.some((worker) => worker.id === item.worker_id)) {
    workers.push({ value: item.worker_id, label: `${item.worker_name ?? ''} (inactivo)` })
  }
  return [
    { key: 'kind', label: 'Tipo', choices: WORK_KINDS, wide: true },
    { key: 'description', label: 'Descripción', example: 'Ej. cambio de balatas delanteras', wide: true },
    { key: 'quantity', label: 'Cantidad', Icon: Hash, inputMode: 'numeric' },
    {
      key: 'unit_price',
      label: 'Precio unitario',
      hint: 'En pesos, por ejemplo 1250.50.',
      prefix: '$',
      inputMode: 'decimal',
    },
    { key: 'worker_id', label: 'Trabajador', options: workers, wide: true },
  ]
}

function quantityError(value: string): string | undefined {
  return QUANTITY_SHAPE.test(value) && Number(value) >= 1
    ? undefined
    : 'La cantidad debe ser un número entero entre 1 y 9999'
}

function priceError(value: string): string | undefined {
  if (value === '') return 'Escribe el precio unitario'
  return parsePrice(value) === null
    ? 'El precio va en pesos, con hasta dos decimales y sin comas; máximo 999999.99'
    : undefined
}

export function validateWorkItemForm(values: WorkItemFormValues) {
  return onlyErrors({
    kind: undefined,
    description: requiredError(values.description, DESCRIPTION_MAX, 'Escribe la descripción'),
    quantity: quantityError(values.quantity),
    unit_price: priceError(values.unit_price),
    worker_id: undefined,
  })
}

/** The valid form as the values the backend stores: the kind, whole numbers and the worker or none. */
function typedWorkItem(values: WorkItemFormValues) {
  return {
    kind: WORK_KINDS.find((known) => known.value === values.kind)?.value ?? 'labor',
    description: values.description,
    quantity: Number(values.quantity),
    unit_price_cents: parsePrice(values.unit_price) ?? 0,
    worker_id: values.worker_id === '' ? null : values.worker_id,
  }
}

/** A new item as the backend takes it; the worker is sent only when one was chosen. */
export function newWorkItemBody(values: WorkItemFormValues): WorkItemCreate {
  const { worker_id, ...item } = typedWorkItem(values)
  return worker_id === null ? item : { ...item, worker_id }
}

/**
 * The fields whose typed value differs from the stored one, compared as the backend stores them:
 * a price typed another way is no change, and a removed worker is an explicit null.
 */
export function workItemChanges(item: WorkItem, values: WorkItemFormValues): WorkItemUpdate {
  const typed = typedWorkItem(values)
  const body: WorkItemUpdate = {}
  if (typed.kind !== item.kind) body.kind = typed.kind
  if (typed.description !== item.description) body.description = typed.description
  if (typed.quantity !== item.quantity) body.quantity = typed.quantity
  if (typed.unit_price_cents !== item.unit_price_cents) body.unit_price_cents = typed.unit_price_cents
  if (typed.worker_id !== item.worker_id) body.worker_id = typed.worker_id
  return body
}

export type CancelFormValues = Record<'reason', string>

export const CANCEL_FIELDS: readonly TextFormField<'reason'>[] = [
  { key: 'reason', label: 'Motivo de la cancelación', multiline: true, wide: true },
]

export const EMPTY_CANCEL_FORM: CancelFormValues = { reason: '' }

export function validateCancelForm(values: CancelFormValues) {
  return onlyErrors({
    reason: requiredError(values.reason, REASON_MAX, 'Escribe el motivo de la cancelación'),
  })
}
