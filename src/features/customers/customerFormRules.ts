import type { Customer } from '../../shared/api/types.ts'
import {
  maxLengthError,
  onlyErrors,
  phoneError,
  requiredError,
  shapeError,
  storedText,
} from '../../shared/ui/fieldRules.ts'
import type { TextFormField } from '../../shared/ui/TextForm.tsx'

type CustomerField = 'name' | 'phone' | 'address' | 'postal_code' | 'rfc'
export type CustomerFormValues = Record<CustomerField, string>

// The same limits the backend enforces.
const NAME_MAX = 160
const ADDRESS_MAX = 300
const POSTAL_CODE_SHAPE = /^[0-9]{5}$/
const RFC_SHAPE = /^[A-Za-z0-9&Ññ]{12,13}$/

export const CUSTOMER_FIELDS: readonly TextFormField<CustomerField>[] = [
  { key: 'name', label: 'Nombre' },
  { key: 'phone', label: 'Teléfono' },
  { key: 'address', label: 'Dirección', hint: 'Opcional.' },
  { key: 'postal_code', label: 'Código postal', hint: 'Opcional.' },
  { key: 'rfc', label: 'RFC', hint: 'Opcional.' },
]

export const EMPTY_CUSTOMER_FORM: CustomerFormValues = {
  name: '',
  phone: '',
  address: '',
  postal_code: '',
  rfc: '',
}

export function customerFormValues(customer: Customer): CustomerFormValues {
  return storedText(customer, EMPTY_CUSTOMER_FORM)
}

export function validateCustomerForm(values: CustomerFormValues) {
  return onlyErrors({
    name: requiredError(values.name, NAME_MAX, 'Escribe el nombre'),
    phone: phoneError(values.phone, true),
    address: maxLengthError(values.address, ADDRESS_MAX),
    postal_code: shapeError(values.postal_code, POSTAL_CODE_SHAPE, 'El código postal debe tener 5 dígitos'),
    rfc: shapeError(
      values.rfc,
      RFC_SHAPE,
      'El RFC debe tener 12 o 13 letras o números, sin espacios ni guiones',
    ),
  })
}
