import { CarFront, Check, ClipboardList, History, ListChecks, UserRound } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { Customer, Vehicle } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { newRequestId } from '../../shared/requestId.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { filledText } from '../../shared/ui/fieldRules.ts'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { Initials } from '../../shared/ui/NameTag.tsx'
import { PageHeader } from '../../shared/ui/PageHeader.tsx'
import { SectionCard } from '../../shared/ui/SectionCard.tsx'
import { showErrors } from '../../shared/ui/showErrors.ts'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, LINK, ROW_BUTTON } from '../../shared/ui/styles.ts'
import { FieldGrid } from '../../shared/ui/TextForm.tsx'
import { useCurrentUser } from '../auth/useCurrentUser.ts'
import {
  type CustomerFormValues,
  customerLabel,
  EMPTY_CUSTOMER_FORM,
  validateCustomerForm,
} from '../customers/customerFormRules.ts'
import {
  EMPTY_VEHICLE_FORM,
  validateVehicleForm,
  type VehicleFormValues,
} from '../vehicles/vehicleFormRules.ts'
import { CustomerMatches } from './CustomerMatches.tsx'
import { InventoryQuestions } from './InventoryQuestions.tsx'
import { type Answer, type Answers, answeredItems, denyUnanswered, NO_ANSWER } from './inventoryRules.ts'
import { MoreFields } from './MoreFields.tsx'
import { CUSTOMER_PARTS, RECEPTION_PARTS, trimmed, VEHICLE_PARTS } from './newOrderRules.ts'
import {
  EMPTY_RECEPTION_FORM,
  type ReceptionFormValues,
  receptionBody,
  validateReceptionForm,
} from './receptionFormRules.ts'
import {
  forgetNewOrderDraft,
  type NewOrderDraft,
  readNewOrderDraft,
  writeNewOrderDraft,
} from './newOrderDraft.ts'
import { NEW_VEHICLE, VehicleChoice } from './VehicleChoice.tsx'

/** The most the backend returns in one page; the vehicles of one customer are shown without paging. */
const MAX_VEHICLES = 100
const VEHICLE_REQUIRED_MESSAGE = 'Elige el vehículo que se recibe'
const SAVED_AT = new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit' })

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
      <PageHeader
        title="Nueva orden"
        description="Cómo llega el vehículo y, al final, de quién es. Lo capturado se guarda solo en este equipo."
      />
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
      params: { query: { customer_id: ownerId, limit: MAX_VEHICLES } },
    })
    return data ? { data: { ownerId, items: data.items } } : { error }
  })
  // While the next customer is read, the answer still is the one of the previous customer.
  const loaded = list.state?.data?.ownerId === ownerId ? list.state.data.items : undefined
  return {
    vehicles: customer === null ? [] : loaded,
    error: customer === null ? null : list.state?.error,
  }
}

/**
 * What is taken when nobody has chosen: the vehicle written on the form, or the only answer with no
 * vehicles or with a single one. The owner is often chosen last, after the vehicle was written.
 */
function defaultChoice(vehicles: readonly Vehicle[] | undefined, written: boolean): string | null {
  if (vehicles === undefined) return null
  if (written || vehicles.length === 0) return NEW_VEHICLE
  return vehicles.length === 1 ? (vehicles[0]?.id ?? null) : null
}

const NO_ANSWERS: Answers = {}

const isBlank = (values: Readonly<Record<string, string>>) =>
  Object.values(values).every((value) => value.trim() === '')

/** Where the form starts: what the draft kept, with the customer of the address when there is one. */
function startOf(draft: NewOrderDraft | null, initialCustomer: Customer | null) {
  const sameCustomer = initialCustomer === null || draft?.customer?.id === initialCustomer.id
  return {
    // A reception of another customer is another request: its id would be refused with other data.
    requestId: sameCustomer ? (draft?.requestId ?? newRequestId()) : newRequestId(),
    customer: initialCustomer ?? draft?.customer ?? null,
    vehicleChoice: sameCustomer ? (draft?.vehicleChoice ?? null) : null,
    customerValues: draft?.customerValues ?? EMPTY_CUSTOMER_FORM,
    vehicleValues: draft?.vehicleValues ?? EMPTY_VEHICLE_FORM,
    receptionValues: draft?.receptionValues ?? EMPTY_RECEPTION_FORM,
    answers: draft?.answers ?? NO_ANSWERS,
  }
}

function NewOrderForm({ initialCustomer }: { initialCustomer: Customer | null }) {
  const navigate = useNavigate()
  const change = useChange()
  const user = useCurrentUser()
  const formRef = useRef<HTMLFormElement>(null)
  // Read once: a reload, a closed tab or a lost connection does not throw away what was captured.
  const [draft] = useState(() => readNewOrderDraft(user.id))
  const [start] = useState(() => startOf(draft, initialCustomer))
  const [restoredAt, setRestoredAt] = useState(draft?.savedAt ?? null)
  const [confirmingReset, setConfirmingReset] = useState(false)
  const [customer, setCustomer] = useState(start.customer)
  const [choice, setChoice] = useState(start.vehicleChoice)
  const [customerValues, setCustomerValues] = useState(start.customerValues)
  const [vehicleValues, setVehicleValues] = useState(start.vehicleValues)
  const [receptionValues, setReceptionValues] = useState(start.receptionValues)
  const [answers, setAnswers] = useState(start.answers)
  /** The name or the phone typed last: what registered customers are looked up by. */
  const [lookup, setLookup] = useState('')
  const [errors, setErrors] = useState(NO_ERRORS)
  // One id for the whole reception, kept with the draft: when an answer is lost, sending it again
  // does not store it twice, not even after a reload.
  const [requestId, setRequestId] = useState(start.requestId)
  const { vehicles, error: vehiclesError } = useVehiclesOf(customer)
  const vehicleChoice = choice ?? defaultChoice(vehicles, !isBlank(vehicleValues))
  const catalog = useLoaded('inventory-concepts', () => api.GET('/api/v1/inventory-concepts'))
  const concepts = catalog.state?.data?.items

  const nothingCaptured =
    isBlank(customerValues) &&
    isBlank(vehicleValues) &&
    isBlank(receptionValues) &&
    Object.keys(answers).length === 0 &&
    choice === null &&
    (customer === null || customer.id === initialCustomer?.id)

  useEffect(() => {
    if (nothingCaptured) {
      forgetNewOrderDraft(user.id)
      return
    }
    writeNewOrderDraft(user.id, {
      requestId,
      customer,
      vehicleChoice: choice,
      customerValues,
      vehicleValues,
      receptionValues,
      answers,
      savedAt: new Date().toISOString(),
    })
  }, [
    nothingCaptured,
    user.id,
    requestId,
    customer,
    choice,
    customerValues,
    vehicleValues,
    receptionValues,
    answers,
  ])

  function startOver() {
    forgetNewOrderDraft(user.id)
    setCustomer(initialCustomer)
    setChoice(null)
    setCustomerValues(EMPTY_CUSTOMER_FORM)
    setVehicleValues(EMPTY_VEHICLE_FORM)
    setReceptionValues(EMPTY_RECEPTION_FORM)
    setAnswers({})
    setLookup('')
    setErrors(NO_ERRORS)
    setRequestId(newRequestId())
    setRestoredAt(null)
    setConfirmingReset(false)
    change.clearError()
  }

  function answerConcept(conceptId: string, next: Partial<Answer>) {
    setAnswers((current) => ({ ...current, [conceptId]: { ...NO_ANSWER, ...current[conceptId], ...next } }))
  }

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

  /** One request stores the customer, the vehicle and the order together, or nothing at all. */
  async function create(typed: {
    customer: CustomerFormValues
    vehicle: VehicleFormValues
    reception: ReceptionFormValues
  }) {
    const { name, ...customerDetails } = typed.customer
    const { brand, model, ...vehicleDetails } = typed.vehicle
    const stored = { orderId: null as string | null }
    const inventory = concepts ? answeredItems(concepts, answers) : []
    const accepted = await change.send(async () => {
      const answer = await api.POST('/api/v1/receptions', {
        body: {
          request_id: requestId,
          customer: customer?.id ?? { name, ...filledText(customerDetails) },
          vehicle:
            vehicleChoice === null || vehicleChoice === NEW_VEHICLE
              ? { brand, model, ...filledText(vehicleDetails) }
              : vehicleChoice,
          ...receptionBody(filledText(typed.reception)),
          ...(inventory.length > 0 ? { inventory } : {}),
        },
      })
      stored.orderId = answer.data?.id ?? null
      return answer
    })
    if (accepted && stored.orderId !== null) {
      forgetNewOrderDraft(user.id)
      await navigate(`/orders/${stored.orderId}`)
    }
  }

  const customerCard = (
    <SectionCard
      title="Propietario"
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
        <>
          <div className="flex items-center gap-3">
            <Initials name={customer.name} />
            <p className="min-w-0 font-medium">{customerLabel(customer)}</p>
          </div>
          {customer.id !== initialCustomer?.id && vehicles?.length ? (
            <p className="text-sm text-ink-muted">
              Este cliente ya tiene vehículos registrados: revisa en Vehículo si es uno de ellos.
            </p>
          ) : null}
        </>
      ) : (
        <>
          <FieldGrid fields={CUSTOMER_PARTS.main} {...customerForm} />
          <CustomerMatches text={lookup} onChoose={changeCustomer} />
          <MoreFields label="Más datos del cliente" fields={CUSTOMER_PARTS.more} {...customerForm} />
        </>
      )}
    </SectionCard>
  )

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-6">
      {restoredAt ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface px-4 py-3 text-sm">
          <p className="flex items-center gap-2">
            <History aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
            {`Se recuperó lo que llevabas capturado (guardado a las ${SAVED_AT.format(new Date(restoredAt))}).`}
          </p>
          {confirmingReset ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-medium">¿Borrar todo lo capturado en esta orden?</span>
              <button type="button" onClick={startOver} className={ROW_BUTTON}>
                Sí, borrar todo
              </button>
              <button type="button" onClick={() => setConfirmingReset(false)} className={ROW_BUTTON}>
                No
              </button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmingReset(true)} className={ROW_BUTTON}>
              Empezar de nuevo
            </button>
          )}
        </div>
      ) : null}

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

      <SectionCard
        title="Inventario del vehículo"
        Icon={ListChecks}
        description="Lo que trae el vehículo al llegar. Lo que no contestes se puede completar en la orden."
      >
        {catalog.state === null ? <LoadingScreen /> : null}
        <ErrorAlert message={catalog.state?.error} />
        {concepts ? (
          <InventoryQuestions
            concepts={concepts}
            answers={answers}
            editable
            onAnswer={answerConcept}
            onDenyUnanswered={() => setAnswers((current) => denyUnanswered(concepts, current))}
          />
        ) : null}
      </SectionCard>

      {customerCard}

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
