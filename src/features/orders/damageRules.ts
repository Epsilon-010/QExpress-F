import type {
  DamageMark,
  DamageMarkCreate,
  DamageMarkUpdate,
  DamageType,
  DamageView,
} from '../../shared/api/types.ts'
import { maxLengthError, onlyErrors } from '../../shared/ui/fieldRules.ts'
import type { TextFormField } from '../../shared/ui/TextForm.tsx'

/** The five views of the car on the paper order, in the order they are drawn. */
export const DAMAGE_VIEWS: readonly { value: DamageView; label: string }[] = [
  { value: 'left', label: 'Lado izquierdo' },
  { value: 'right', label: 'Lado derecho' },
  { value: 'top', label: 'Superior' },
  { value: 'front', label: 'Frente' },
  { value: 'rear', label: 'Trasera' },
]

export const DAMAGE_TYPES: readonly { value: DamageType; label: string }[] = [
  { value: 'dent', label: 'Golpe' },
  { value: 'scratch', label: 'Rayón' },
  { value: 'crack', label: 'Rotura' },
  { value: 'missing', label: 'Faltante' },
  { value: 'other', label: 'Otro' },
]

export function viewLabel(view: DamageView): string {
  return DAMAGE_VIEWS.find((known) => known.value === view)?.label ?? view
}

export function damageTypeLabel(type: DamageType): string {
  return DAMAGE_TYPES.find((known) => known.value === type)?.label ?? type
}

/** A place on a view, from 0 to 1 on each axis, whatever the size the view is drawn at. */
export interface ViewPoint {
  x: number
  y: number
}

export const VIEW_CENTRE: ViewPoint = { x: 0.5, y: 0.5 }

const insideUnit = (value: number) => Math.min(1, Math.max(0, value))

/** Where a click fell on a view drawn in `box`; a click on the very edge or past it stays on the view. */
export function pointInView(box: DOMRect, clientX: number, clientY: number): ViewPoint {
  return {
    x: insideUnit((clientX - box.left) / box.width),
    y: insideUnit((clientY - box.top) / box.height),
  }
}

type DamageField = 'damage_type' | 'note'
export type DamageFormValues = Record<DamageField, string>

// The same limit the backend enforces.
const NOTE_MAX = 200

export const DAMAGE_FIELDS: readonly TextFormField<DamageField>[] = [
  { key: 'damage_type', label: 'Tipo de daño', choices: DAMAGE_TYPES, wide: true },
  { key: 'note', label: 'Nota', example: 'Ej. puerta delantera, 10 cm', optional: true, wide: true },
]

export const NEW_DAMAGE_FORM: DamageFormValues = { damage_type: 'dent', note: '' }

export function damageFormValues(mark: DamageMark): DamageFormValues {
  return { damage_type: mark.damage_type, note: mark.note ?? '' }
}

export function validateDamageForm(values: DamageFormValues) {
  return onlyErrors({ damage_type: undefined, note: maxLengthError(values.note, NOTE_MAX) })
}

const typeOf = (chosen: string | undefined) => DAMAGE_TYPES.find((known) => known.value === chosen)?.value

/** The typed fields as the backend takes them: the chosen text of the list as a kind of damage. */
export function damageBody(typed: Partial<DamageFormValues>): DamageMarkUpdate {
  const body: DamageMarkUpdate = {}
  const type = typeOf(typed.damage_type)
  if (type) body.damage_type = type
  if (typed.note !== undefined) body.note = typed.note
  return body
}

/** A new mark as the backend takes it: where it is, what it is and its note when one was typed. */
export function newDamageBody(view: DamageView, at: ViewPoint, values: DamageFormValues): DamageMarkCreate {
  const body: DamageMarkCreate = {
    view,
    x: at.x,
    y: at.y,
    damage_type: typeOf(values.damage_type) ?? 'other',
  }
  if (values.note !== '') body.note = values.note
  return body
}
