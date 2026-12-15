import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { Customer, Vehicle } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { filledText } from '../../shared/ui/fieldRules.ts'
import { SearchBox } from '../../shared/ui/ListControls.tsx'
import { pageParams } from '../../shared/ui/listQuery.ts'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { FIELD_LABEL, LINK, PAGE_TITLE } from '../../shared/ui/styles.ts'
import { TextForm } from '../../shared/ui/TextForm.tsx'
import {
  EMPTY_RECEPTION_FORM,
  NEW_RECEPTION_FIELDS,
  type ReceptionFormValues,
  receptionBody,
  validateReceptionForm,
} from './receptionFormRules.ts'

const NEW_ORDER_PATH = '/orders/new'
const SECTION_TITLE = 'text-lg font-semibold'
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
      <h1 className={PAGE_TITLE}>Nueva orden</h1>
      {customerId === null ? <CustomerPicker /> : <Reception key={customerId} customerId={customerId} />}
    </section>
  )
}

function CustomerPicker() {
  const [search, setSearch] = useState<string | null>(null)

  return (
    <section className="flex flex-col gap-4">
      <h2 className={SECTION_TITLE}>Cliente</h2>
      <SearchBox label="Buscar cliente" onSearch={setSearch} />
      {search === null ? (
        <p className="text-ink-muted">Busca al cliente que trae el vehículo.</p>
      ) : (
        <CustomerResults search={search} />
      )}
    </section>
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
      {page?.items.length === 0 ? <p className="text-ink-muted">No hay clientes con ese dato.</p> : null}
      {page?.items.length ? (
        <ul className="flex flex-col gap-2">
          {page.items.map((customer) => (
            <li key={customer.id} className="flex flex-wrap gap-3 text-sm">
              <Link to={`${NEW_ORDER_PATH}?customer=${customer.id}`} className={LINK}>
                {customer.name}
              </Link>
              <span className="text-ink-muted">{customer.phone}</span>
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
      <ErrorAlert message={state.error} />
      {state.data ? <ReceptionOf customer={state.data} /> : null}
      <Link to={NEW_ORDER_PATH} className={`${LINK} self-start`}>
        Cambiar cliente
      </Link>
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
      <p className="font-medium">
        {customer.name} · {customer.phone}
      </p>

      {list.state === null ? <LoadingScreen /> : null}
      <ErrorAlert message={list.state?.error} />
      {vehicles?.length === 0 ? (
        <p className="text-ink-muted">
          Este cliente no tiene vehículos registrados.{' '}
          <Link to={`/customers/${customer.id}`} className={LINK}>
            Registrar un vehículo
          </Link>
        </p>
      ) : null}
      {vehicles?.length ? (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className={`${FIELD_LABEL} mb-2`}>Vehículo</legend>
            {vehicles.map((vehicle) => (
              <label key={vehicle.id} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="vehicle"
                  checked={vehicle.id === vehicleId}
                  onChange={() => choose(vehicle.id)}
                />
                {vehicleLabel(vehicle)}
              </label>
            ))}
          </fieldset>
          <ErrorAlert message={vehicleMissing ? VEHICLE_REQUIRED_MESSAGE : change.error} />
          <h2 className={SECTION_TITLE}>Recepción</h2>
          <TextForm
            fields={NEW_RECEPTION_FIELDS}
            initialValues={EMPTY_RECEPTION_FORM}
            validate={(values) => validateReceptionForm(values)}
            saving={change.saving}
            onSubmit={(values) => void create(values)}
            onCancel={() => void navigate('/orders')}
          />
        </>
      ) : null}
    </>
  )
}
