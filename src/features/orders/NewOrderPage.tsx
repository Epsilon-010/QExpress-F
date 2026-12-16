import { CarFront, ChevronRight, ClipboardList, Search, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { Customer, Vehicle } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { EmptyState } from '../../shared/ui/EmptyState.tsx'
import { filledText } from '../../shared/ui/fieldRules.ts'
import { SearchBox } from '../../shared/ui/ListControls.tsx'
import { pageParams } from '../../shared/ui/listQuery.ts'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { Initials } from '../../shared/ui/NameTag.tsx'
import { PageHeader } from '../../shared/ui/PageHeader.tsx'
import { Plates } from '../../shared/ui/Plates.tsx'
import { SectionCard } from '../../shared/ui/SectionCard.tsx'
import { BUTTON_SECONDARY, LINK } from '../../shared/ui/styles.ts'
import { TextForm } from '../../shared/ui/TextForm.tsx'
import {
  EMPTY_RECEPTION_FORM,
  NEW_RECEPTION_FIELDS,
  type ReceptionFormValues,
  receptionBody,
  validateReceptionForm,
} from './receptionFormRules.ts'

const NEW_ORDER_PATH = '/orders/new'
/** The most the backend returns in one page; the vehicles of one customer are shown without paging. */
const MAX_VEHICLES = 100

const vehicleLabel = (vehicle: Vehicle) =>
  `${vehicle.brand} ${vehicle.model} · ${vehicle.plates ?? 'sin placas'}`

/**
 * The reception of a vehicle. The customer is in the address (`?customer=<id>`), so the page of a
 * customer can link straight to its new order; without it the first step is to find the customer.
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
        description="Tres pasos: quién trae el vehículo, cuál es y cómo llega."
      />
      {customerId === null ? <CustomerPicker /> : <Reception key={customerId} customerId={customerId} />}
    </section>
  )
}

function CustomerPicker() {
  const [search, setSearch] = useState<string | null>(null)

  return (
    <SectionCard
      title="1. Cliente"
      Icon={UserRound}
      description="¿Es nuevo? Regístralo primero en Clientes."
      action={
        <Link to="/customers" className={`${LINK} text-sm`}>
          Ir a Clientes
        </Link>
      }
    >
      <SearchBox label="Buscar cliente" example="Nombre, teléfono o RFC" onSearch={setSearch} />
      {search === null ? (
        <EmptyState Icon={Search}>Busca al cliente que trae el vehículo.</EmptyState>
      ) : (
        <CustomerResults search={search} />
      )}
    </SectionCard>
  )
}

function CustomerResults({ search }: { search: string }) {
  const list = useLoaded(search, () =>
    api.GET('/api/v1/customers', { params: { query: pageParams({ q: search, offset: 0 }) } }),
  )
  const page = list.state?.data

  if (list.state === null) return <LoadingScreen />

  return (
    <>
      <ErrorAlert message={list.state.error} />
      {page?.items.length === 0 ? <EmptyState Icon={Search}>No hay clientes con ese dato.</EmptyState> : null}
      {page?.items.length ? (
        <ul className="grid gap-2 md:grid-cols-2">
          {page.items.map((customer) => (
            <li
              key={customer.id}
              className="relative flex items-center gap-3 rounded-xl bg-canvas p-3 text-sm transition-colors hover:bg-raised"
            >
              <Initials name={customer.name} />
              <span className="flex min-w-0 flex-col">
                {/* The link covers the whole row. */}
                <Link
                  to={`${NEW_ORDER_PATH}?customer=${customer.id}`}
                  className="truncate font-medium after:absolute after:inset-0"
                >
                  {customer.name}
                </Link>
                <span className="text-ink-muted">{customer.phone}</span>
              </span>
              <ChevronRight aria-hidden="true" className="ml-auto size-5 shrink-0 text-ink-muted" />
            </li>
          ))}
        </ul>
      ) : null}
      {page && page.total > page.items.length ? (
        <p className="text-sm text-ink-muted">Hay más clientes; escribe más para acotar.</p>
      ) : null}
    </>
  )
}

function Reception({ customerId }: { customerId: string }) {
  const { state } = useLoaded(customerId, () =>
    api.GET('/api/v1/customers/{customer_id}', { params: { path: { customer_id: customerId } } }),
  )

  if (state === null) return <LoadingScreen />

  return (
    <>
      <SectionCard
        title="1. Cliente"
        Icon={UserRound}
        action={
          <Link to={NEW_ORDER_PATH} className={BUTTON_SECONDARY}>
            Cambiar cliente
          </Link>
        }
      >
        <ErrorAlert message={state.error} />
        {state.data ? (
          <p className="font-medium">
            {state.data.name} · {state.data.phone}
          </p>
        ) : null}
      </SectionCard>
      {state.data ? <ReceptionOf customer={state.data} /> : null}
    </>
  )
}

const VEHICLE_REQUIRED_MESSAGE = 'Elige el vehículo que se recibe'

function ReceptionOf({ customer }: { customer: Customer }) {
  const navigate = useNavigate()
  const change = useChange()
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [vehicleMissing, setVehicleMissing] = useState(false)
  const list = useLoaded(customer.id, () =>
    api.GET('/api/v1/vehicles', {
      params: { query: { customer_id: customer.id, limit: MAX_VEHICLES, offset: 0 } },
    }),
  )
  const vehicles = list.state?.data?.items
  // A customer with a single vehicle needs no choice.
  const onlyVehicle = vehicles?.length === 1 ? vehicles[0] : undefined
  const vehicleId = chosenId ?? onlyVehicle?.id ?? null

  function choose(id: string) {
    setChosenId(id)
    setVehicleMissing(false)
  }

  async function create(values: ReceptionFormValues) {
    if (vehicleId === null) {
      setVehicleMissing(true)
      return
    }
    const created: { id: string | null } = { id: null }
    const accepted = await change.send(async () => {
      const answer = await api.POST('/api/v1/orders', {
        body: { customer_id: customer.id, vehicle_id: vehicleId, ...receptionBody(filledText(values)) },
      })
      created.id = answer.data?.id ?? null
      return answer
    })
    if (accepted && created.id !== null) await navigate(`/orders/${created.id}`)
  }

  return (
    <>
      <SectionCard title="2. Vehículo" Icon={CarFront} description="¿Cuál vehículo se recibe?">
        {list.state === null ? <LoadingScreen /> : null}
        <ErrorAlert message={list.state?.error} />
        {vehicles?.length === 0 ? (
          <EmptyState Icon={CarFront}>
            Este cliente no tiene vehículos registrados.{' '}
            <Link to={`/customers/${customer.id}`} className={LINK}>
              Registrar un vehículo
            </Link>
          </EmptyState>
        ) : null}
        {vehicles?.length ? (
          <fieldset className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <legend className="sr-only">Vehículo</legend>
            {vehicles.map((vehicle) => (
              <label
                key={vehicle.id}
                className="relative flex cursor-pointer items-center gap-3 rounded-xl border-2 border-line p-4 transition-colors hover:border-field-line has-checked:border-accent has-checked:bg-accent/5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
              >
                <input
                  type="radio"
                  name="vehicle"
                  aria-label={vehicleLabel(vehicle)}
                  checked={vehicle.id === vehicleId}
                  onChange={() => choose(vehicle.id)}
                  className="size-4.5 shrink-0"
                />
                <span className="flex min-w-0 flex-col items-start gap-1.5">
                  <span className="font-semibold">
                    {vehicle.brand} {vehicle.model}
                  </span>
                  {vehicle.plates ? (
                    <Plates value={vehicle.plates} />
                  ) : (
                    <span className="text-sm text-ink-muted">Sin placas</span>
                  )}
                </span>
              </label>
            ))}
          </fieldset>
        ) : null}
        <ErrorAlert message={vehicleMissing ? VEHICLE_REQUIRED_MESSAGE : null} />
      </SectionCard>

      {vehicles?.length ? (
        <SectionCard
          title="3. Recepción"
          Icon={ClipboardList}
          description="Lo que no sepas ahora se puede completar después en la orden."
        >
          <TextForm
            fields={NEW_RECEPTION_FIELDS}
            initialValues={EMPTY_RECEPTION_FORM}
            validate={(values) => validateReceptionForm(values)}
            saving={change.saving}
            submitLabel="Crear orden"
            onSubmit={(values) => void create(values)}
            onCancel={() => void navigate('/orders')}
          />
          <ErrorAlert message={vehicleMissing ? null : change.error} />
        </SectionCard>
      ) : null}
    </>
  )
}
