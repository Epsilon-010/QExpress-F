import { CarFront, Check, ClipboardList, UserRound } from 'lucide-react'
import { type FormEvent, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { Customer, Vehicle } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { filledText } from '../../shared/ui/fieldRules.ts'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { Initials } from '../../shared/ui/NameTag.tsx'
import { PageHeader } from '../../shared/ui/PageHeader.tsx'
import { SectionCard } from '../../shared/ui/SectionCard.tsx'
import { showErrors } from '../../shared/ui/showErrors.ts'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, LINK } from '../../shared/ui/styles.ts'
import { FieldGrid } from '../../shared/ui/TextForm.tsx'
import {
  type CustomerFormValues,
  EMPTY_CUSTOMER_FORM,
  validateCustomerForm,
} from '../customers/customerFormRules.ts'
import {
  EMPTY_VEHICLE_FORM,
  validateVehicleForm,
  type VehicleFormValues,
} from '../vehicles/vehicleFormRules.ts'
import { CustomerMatches } from './CustomerMatches.tsx'
import { MoreFields } from './MoreFields.tsx'
import { CUSTOMER_PARTS, RECEPTION_PARTS, trimmed, VEHICLE_PARTS } from './newOrderRules.ts'
import {
  EMPTY_RECEPTION_FORM,
  type ReceptionFormValues,
  receptionBody,
  validateReceptionForm,
} from './receptionFormRules.ts'
import { NEW_VEHICLE, VehicleChoice } from './VehicleChoice.tsx'

/** The most the backend returns in one page; the vehicles of one customer are shown without paging. */
const MAX_VEHICLES = 100
const VEHICLE_REQUIRED_MESSAGE = 'Elige el vehículo que se recibe'

/**
 * The reception of a vehicle, on one screen: the customer and the vehicle are chosen or registered
 * here, with the order. The page of a customer links to it with the customer in the address
 * (`?customer=<id>`).
 */
export function NewOrderPage() {
  const [params] = useSearchParams()
  const customerId = params.get('customer')

  return (
    <section className="flex flex-col gap-6">
      <Link to="/orders" className={`${LINK} self-start`}>
        Volver a órdenes
      </Link>
      <PageHeader title="Nueva orden" description="Quién trae el vehículo, cuál es y cómo llega." />
      {customerId === null ? (
        <NewOrderForm key="new" initialCustomer={null} />
      ) : (
        <NewOrderOf key={customerId} customerId={customerId} />
      )}
    </section>
  )
}

function NewOrderOf({ customerId }: { customerId: string }) {
  const { state } = useLoaded(customerId, () =>
    api.GET('/api/v1/customers/{customer_id}', { params: { path: { customer_id: customerId } } }),
  )
  if (state === null) return <LoadingScreen />

  return (
    <>
      <ErrorAlert message={state.error} />
      <NewOrderForm initialCustomer={state.data} />
    </>
  )
}

interface FormErrors {
  customer: Partial<CustomerFormValues>
  vehicle: Partial<VehicleFormValues>
  reception: Partial<ReceptionFormValues>
  vehicleMissing: boolean
}

const NO_ERRORS: FormErrors = { customer: {}, vehicle: {}, reception: {}, vehicleMissing: false }

/** The vehicles of the customer, or undefined until they are read; a customer not registered yet has none. */
function useVehiclesOf(customer: Customer | null) {
  const ownerId = customer?.id ?? ''
  const list = useLoaded(ownerId, async () => {
    if (ownerId === '') return { data: { ownerId, items: [] as Vehicle[] } }
    const { data, error } = await api.GET('/api/v1/vehicles', {
      params: { query: { customer_id: ownerId, limit: MAX_VEHICLES, offset: 0 } },
    })
    return data ? { data: { ownerId, items: data.items } } : { error }
  })
  // While the next customer is read, the answer still is the one of the previous customer.
  const loaded = list.state?.data?.ownerId === ownerId ? list.state.data.items : undefined
  return {
    vehicles: customer === null ? [] : loaded,
    error: customer === null ? null : list.state?.error,
    reload: list.reload,
  }
}

/** What is taken when nobody has chosen: there is only one answer with no vehicles or with a single one. */
function defaultChoice(vehicles: readonly Vehicle[] | undefined): string | null {
  if (vehicles === undefined || vehicles.length > 1) return null
  return vehicles[0]?.id ?? NEW_VEHICLE
}

function NewOrderForm({ initialCustomer }: { initialCustomer: Customer | null }) {
  const navigate = useNavigate()
  const change = useChange()
  const formRef = useRef<HTMLFormElement>(null)
  const [customer, setCustomer] = useState(initialCustomer)
  const [choice, setChoice] = useState<string | null>(null)
  const [customerValues, setCustomerValues] = useState(EMPTY_CUSTOMER_FORM)
  const [vehicleValues, setVehicleValues] = useState(EMPTY_VEHICLE_FORM)
  const [receptionValues, setReceptionValues] = useState(EMPTY_RECEPTION_FORM)
  /** The name or the phone typed last: what registered customers are looked up by. */
  const [lookup, setLookup] = useState('')
  const [errors, setErrors] = useState(NO_ERRORS)
  const { vehicles, error: vehiclesError, reload } = useVehiclesOf(customer)
  const vehicleChoice = choice ?? defaultChoice(vehicles)

  const customerForm = {
    values: customerValues,
    errors: errors.customer,
    onChange: (key: keyof CustomerFormValues, value: string) => {
      setCustomerValues((current) => ({ ...current, [key]: value }))
      if (key === 'name' || key === 'phone') setLookup(value)
    },
  }
  const vehicleForm = {
    values: vehicleValues,
    errors: errors.vehicle,
    onChange: (key: keyof VehicleFormValues, value: string) =>
      setVehicleValues((current) => ({ ...current, [key]: value })),
  }
  const receptionForm = {
    values: receptionValues,
    errors: errors.reception,
    onChange: (key: keyof ReceptionFormValues, value: string) =>
      setReceptionValues((current) => ({ ...current, [key]: value })),
  }

  function changeCustomer(next: Customer | null) {
    setCustomer(next)
    setChoice(null)
    setLookup('')
    setErrors(NO_ERRORS)
    change.clearError()
  }

  function chooseVehicle(next: string) {
    setChoice(next)
    setErrors((current) => ({ ...current, vehicle: {}, vehicleMissing: false }))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const typed = {
      customer: trimmed(customerValues),
      vehicle: trimmed(vehicleValues),
      reception: trimmed(receptionValues),
    }
    const found: FormErrors = {
      customer: customer === null ? validateCustomerForm(typed.customer) : {},
      vehicle: vehicleChoice === NEW_VEHICLE ? validateVehicleForm(typed.vehicle) : {},
      reception: validateReceptionForm(typed.reception),
      vehicleMissing: vehicleChoice === null,
    }
    showErrors(formRef.current, () => setErrors(found))
    const wrong = [found.customer, found.vehicle, found.reception].some((part) => Object.keys(part).length)
    if (!wrong && !found.vehicleMissing) void create(typed)
  }

  /** Registers what is new and then the order. What was accepted is kept, so trying again does not repeat it. */
  async function create(typed: {
    customer: CustomerFormValues
    vehicle: VehicleFormValues
    reception: ReceptionFormValues
  }) {
    const saved = {
      customer,
      vehicleId: vehicleChoice === NEW_VEHICLE ? null : vehicleChoice,
      orderId: null as string | null,
    }
    const accepted = await change.send(async () => {
      if (saved.customer === null) {
        const { name, phone, ...optional } = typed.customer
        const answer = await api.POST('/api/v1/customers', {
          body: { name, phone, ...filledText(optional) },
        })
        if (!answer.data) return answer
        saved.customer = answer.data
      }
      const customerId = saved.customer.id
      if (saved.vehicleId === null) {
        const { brand, model, ...optional } = typed.vehicle
        const answer = await api.POST('/api/v1/vehicles', {
          body: { customer_id: customerId, brand, model, ...filledText(optional) },
        })
        if (!answer.data) return answer
        saved.vehicleId = answer.data.id
      }
      const answer = await api.POST('/api/v1/orders', {
        body: {
          customer_id: customerId,
          vehicle_id: saved.vehicleId,
          ...receptionBody(filledText(typed.reception)),
        },
      })
      saved.orderId = answer.data?.id ?? null
      return answer
    })
    if (accepted && saved.orderId !== null) {
      await navigate(`/orders/${saved.orderId}`)
      return
    }
    setCustomer(saved.customer)
    if (saved.vehicleId !== null) setChoice(saved.vehicleId)
    reload()
  }

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-6">
      <SectionCard
        title="Cliente"
        Icon={UserRound}
        description={
          customer ? undefined : 'Escribe su nombre o teléfono: si ya está registrado, aparece aquí.'
        }
        action={
          customer ? (
            <button type="button" onClick={() => changeCustomer(null)} className={BUTTON_SECONDARY}>
              Cambiar cliente
            </button>
          ) : null
        }
      >
        {customer ? (
          <div className="flex items-center gap-3">
            <Initials name={customer.name} />
            <p className="min-w-0 font-medium">
              {customer.name} · {customer.phone}
            </p>
          </div>
        ) : (
          <>
            <FieldGrid fields={CUSTOMER_PARTS.main} {...customerForm} />
            <CustomerMatches text={lookup} onChoose={changeCustomer} />
            <MoreFields label="Más datos del cliente" fields={CUSTOMER_PARTS.more} {...customerForm} />
          </>
        )}
      </SectionCard>

      <SectionCard title="Vehículo" Icon={CarFront}>
        {vehicles === undefined && !vehiclesError ? <LoadingScreen /> : null}
        <ErrorAlert message={vehiclesError} />
        {vehicles?.length ? (
          <VehicleChoice vehicles={vehicles} chosen={vehicleChoice} onChoose={chooseVehicle} />
        ) : null}
        {vehicleChoice === NEW_VEHICLE ? (
          <>
            <FieldGrid fields={VEHICLE_PARTS.main} {...vehicleForm} />
            <MoreFields label="Más datos del vehículo" fields={VEHICLE_PARTS.more} {...vehicleForm} />
          </>
        ) : null}
        <ErrorAlert message={errors.vehicleMissing && !vehiclesError ? VEHICLE_REQUIRED_MESSAGE : null} />
      </SectionCard>

      <SectionCard
        title="Recepción"
        Icon={ClipboardList}
        description="Lo que no sepas ahora se puede completar después en la orden."
      >
        <FieldGrid fields={RECEPTION_PARTS.main} {...receptionForm} />
        <MoreFields label="Más datos de la recepción" fields={RECEPTION_PARTS.more} {...receptionForm} />
      </SectionCard>

      <ErrorAlert message={change.error} />
      {vehiclesError ? null : (
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={change.saving} className={BUTTON_PRIMARY}>
            <Check aria-hidden="true" className="size-4" />
            {change.saving ? 'Guardando…' : 'Crear orden'}
          </button>
          <Link to="/orders" className={BUTTON_SECONDARY}>
            Cancelar
          </Link>
        </div>
      )}
    </form>
  )
}
