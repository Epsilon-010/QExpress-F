import type { TextFormField } from '../../shared/ui/TextForm.tsx'
import { CUSTOMER_FIELDS } from '../customers/customerFormRules.ts'
import { VEHICLE_FIELDS } from '../vehicles/vehicleFormRules.ts'
import { NEW_RECEPTION_FIELDS, type ReceptionFormValues } from './receptionFormRules.ts'

/** The fields always in sight and the ones behind "Más datos". */
interface SplitFields<K extends string> {
  main: readonly TextFormField<K>[]
  more: readonly TextFormField<K>[]
}

/** `mainKeys` also says the order in which the main fields are drawn. */
function split<K extends string>(
  fields: readonly TextFormField<K>[],
  mainKeys: readonly NoInfer<K>[],
): SplitFields<K> {
  return {
    main: mainKeys.flatMap((key) => fields.filter((field) => field.key === key)),
    more: fields.filter((field) => !mainKeys.includes(field.key)),
  }
}

export const CUSTOMER_PARTS = split(CUSTOMER_FIELDS, ['name', 'phone'])
export const VEHICLE_PARTS = split(VEHICLE_FIELDS, ['brand', 'model', 'plates', 'color'])
/** What changes on this screen in the fields of the reception. */
const RECEPTION_LOOKS: Partial<Record<keyof ReceptionFormValues, { label?: string; wide?: boolean }>> = {
  // Next to the promised date, to keep the form short.
  odometer_km: { wide: false },
  // The color of the vehicle is on the same screen, so the box of the paper order says its whole name.
  color_tag: { label: 'Casilla COLOR' },
}

export const RECEPTION_PARTS = split(
  NEW_RECEPTION_FIELDS.map((field) => Object.assign({}, field, RECEPTION_LOOKS[field.key])),
  ['odometer_km', 'promised_at', 'fuel_level', 'notes'],
)

export function trimmed<K extends string>(values: Record<K, string>): Record<K, string> {
  const result = { ...values }
  for (const key in values) result[key] = values[key].trim()
  return result
}
