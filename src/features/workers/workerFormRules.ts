import { Phone, UserRound, Wrench } from 'lucide-react'
import type { Worker } from '../../shared/api/types.ts'
import {
  maxLengthError,
  onlyErrors,
  phoneError,
  requiredError,
  storedText,
} from '../../shared/ui/fieldRules.ts'
import type { TextFormField } from '../../shared/ui/TextForm.tsx'

type WorkerField = 'name' | 'phone' | 'specialty'
export type WorkerFormValues = Record<WorkerField, string>

// The same limits the backend enforces.
const NAME_MAX = 120
const SPECIALTY_MAX = 120

export const WORKER_FIELDS: readonly TextFormField<WorkerField>[] = [
  { key: 'name', label: 'Nombre', example: 'Nombre completo', Icon: UserRound, wide: true },
  {
    key: 'phone',
    label: 'Teléfono',
    example: '10 dígitos',
    Icon: Phone,
    inputMode: 'tel',
    optional: true,
  },
  { key: 'specialty', label: 'Especialidad', example: 'Ej. frenos, pintura', Icon: Wrench, optional: true },
]

export const EMPTY_WORKER_FORM: WorkerFormValues = { name: '', phone: '', specialty: '' }

export function workerFormValues(worker: Worker): WorkerFormValues {
  return storedText(worker, EMPTY_WORKER_FORM)
}

export function validateWorkerForm(values: WorkerFormValues) {
  return onlyErrors({
    name: requiredError(values.name, NAME_MAX, 'Escribe el nombre'),
    phone: phoneError(values.phone, false),
    specialty: maxLengthError(values.specialty, SPECIALTY_MAX),
  })
}
