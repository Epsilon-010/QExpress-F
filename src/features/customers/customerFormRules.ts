import { House, MapPin, Phone, ReceiptText, UserRound } from 'lucide-react'
import type { Customer } from '../../shared/api/types.ts'
import {
  maxLengthError,
  onlyErrors,
  phoneError,
  requiredError,
  shapeError,
  storedText,
} from '../../shared/ui/fieldRules.ts'
import type { FieldGroup, TextFormField } from '../../shared/ui/TextForm.tsx'

type CustomerField = 'name' | 'phone' | 'address' | 'postal_code' | 'rfc'
export type CustomerFormValues = Record<CustomerField, string>

// The same limits the backend enforces.
const NAME_MAX = 160
const ADDRESS_MAX = 300
const POSTAL_CODE_SHAPE = /^[0-9]{5}$/
const RFC_SHAPE = /^[A-Za-z0-9&Ññ]{12,13}$/

const CONTACT: FieldGroup = { title: 'Datos de contacto', Icon: UserRound }
const BILLING: FieldGroup = { title: 'Domicilio y factura', Icon: MapPin }

export const CUSTOMER_FIELDS: readonly TextFormField<CustomerField>[] = [
  { key: 'name', label: 'Nombre', example: 'Nombre completo o empresa', Icon: UserRound, group: CONTACT },
  {
    key: 'phone',
    label: 'Teléfono',
    example: '10 dígitos',
    Icon: Phone,
    inputMode: 'tel',
    optional: true,
    group: CONTACT,
  },
  {
    key: 'address',
    label: 'Dirección',
    example: 'Calle, número y colonia',
    Icon: House,
    optional: true,
    wide: true,
    group: BILLING,
  },
  {
    key: 'postal_code',
    label: 'Código postal',
    example: '5 dígitos',
    Icon: MapPin,
    inputMode: 'numeric',
    optional: true,
    group: BILLING,
  },
  {
    key: 'rfc',
    label: 'RFC',
    example: '12 o 13 letras y números',
    Icon: ReceiptText,
    optional: true,
    group: BILLING,
  },
]

export const EMPTY_CUSTOMER_FORM: CustomerFormValues = {
  name: '',
  phone: '',
  address: '',
  postal_code: '',
  rfc: '',
}

/** The customer in one line: the name and, when there is one, the phone. */
export function customerLabel({ name, phone }: Pick<Customer, 'name' | 'phone'>): string {
  return phone === null ? name : `${name} · ${phone}`
}

export function customerFormValues(customer: Customer): CustomerFormValues {
  return storedText(customer, EMPTY_CUSTOMER_FORM)
}

export function validateCustomerForm(values: CustomerFormValues) {
  return onlyErrors({
    name: requiredError(values.name, NAME_MAX, 'Escribe el nombre'),
    phone: phoneError(values.phone),
    address: maxLengthError(values.address, ADDRESS_MAX),
    postal_code: shapeError(values.postal_code, POSTAL_CODE_SHAPE, 'El código postal debe tener 5 dígitos'),
    rfc: shapeError(
      values.rfc,
      RFC_SHAPE,
      'El RFC debe tener 12 o 13 letras o números, sin espacios ni guiones',
    ),
  })
}
