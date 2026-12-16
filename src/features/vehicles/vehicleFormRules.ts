import { CarFront, Cog, IdCard, Palette, ScanBarcode, Shapes } from 'lucide-react'
import type { Vehicle } from '../../shared/api/types.ts'
import {
  maxLengthError,
  onlyErrors,
  requiredError,
  shapeError,
  storedText,
} from '../../shared/ui/fieldRules.ts'
import type { FieldGroup, TextFormField } from '../../shared/ui/TextForm.tsx'

type VehicleField = 'brand' | 'model' | 'type' | 'color' | 'plates' | 'vin' | 'engine_number'
export type VehicleFormValues = Record<VehicleField, string>

// The same limits the backend enforces. It stores plates uppercase and without spaces or dashes.
const BRAND_MAX = 60
const MODEL_MAX = 60
const TYPE_MAX = 60
const COLOR_MAX = 40
const ENGINE_NUMBER_MAX = 40
const PLATES_SHAPE = /^[ -]*(?:[A-Za-z0-9][ -]*){1,15}$/
const VIN_SHAPE = /^[A-Za-z0-9]{5,17}$/

const LOOKS: FieldGroup = { title: 'Cómo es el vehículo', Icon: CarFront }
const IDENTITY: FieldGroup = { title: 'Cómo se identifica', Icon: ScanBarcode }

export const VEHICLE_FIELDS: readonly TextFormField<VehicleField>[] = [
  { key: 'brand', label: 'Marca', example: 'Ej. Nissan', Icon: CarFront, group: LOOKS },
  { key: 'model', label: 'Modelo', example: 'Ej. Versa 2020', Icon: CarFront, group: LOOKS },
  { key: 'type', label: 'Tipo', example: 'Ej. sedán, pickup', Icon: Shapes, optional: true, group: LOOKS },
  { key: 'color', label: 'Color', example: 'Ej. rojo', Icon: Palette, optional: true, group: LOOKS },
  { key: 'plates', label: 'Placas', example: 'Ej. ABC1234', Icon: IdCard, optional: true, group: IDENTITY },
  {
    key: 'vin',
    label: 'Número de serie',
    example: 'Hasta 17 letras y números',
    Icon: ScanBarcode,
    optional: true,
    group: IDENTITY,
  },
  {
    key: 'engine_number',
    label: 'Número de motor',
    example: 'Como está grabado en el motor',
    Icon: Cog,
    optional: true,
    group: IDENTITY,
  },
]

export const EMPTY_VEHICLE_FORM: VehicleFormValues = {
  brand: '',
  model: '',
  type: '',
  color: '',
  plates: '',
  vin: '',
  engine_number: '',
}

export function vehicleFormValues(vehicle: Vehicle): VehicleFormValues {
  return storedText(vehicle, EMPTY_VEHICLE_FORM)
}

export function validateVehicleForm(values: VehicleFormValues) {
  return onlyErrors({
    brand: requiredError(values.brand, BRAND_MAX, 'Escribe la marca'),
    model: requiredError(values.model, MODEL_MAX, 'Escribe el modelo'),
    type: maxLengthError(values.type, TYPE_MAX),
    color: maxLengthError(values.color, COLOR_MAX),
    plates: shapeError(
      values.plates,
      PLATES_SHAPE,
      'Las placas solo pueden tener letras, números, espacios y guiones (máximo 15 letras o números)',
    ),
    vin: shapeError(values.vin, VIN_SHAPE, 'El número de serie debe tener entre 5 y 17 letras o números'),
    engine_number: maxLengthError(values.engine_number, ENGINE_NUMBER_MAX),
  })
}
