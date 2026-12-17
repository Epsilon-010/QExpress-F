import { ClipboardList, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { api } from '../../shared/api/client.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { DataTable, ErrorAlert, TABLE_CELL, TABLE_ROW } from '../../shared/ui/DataTable.tsx'
import { Plates } from '../../shared/ui/Plates.tsx'
import { Pager, SearchBox } from '../../shared/ui/ListControls.tsx'
import { FIRST_PAGE, pageParams } from '../../shared/ui/listQuery.ts'
import { EmptyState } from '../../shared/ui/EmptyState.tsx'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { PageHeader } from '../../shared/ui/PageHeader.tsx'
import { SelectField } from '../../shared/ui/SelectField.tsx'
import { BUTTON_PRIMARY, LINK, TOOLBAR } from '../../shared/ui/styles.ts'
import { folioLabel, formatMoment, ORDER_STATUSES } from './orderLabels.ts'
import { OrderStatusBadge } from './OrderStatusBadge.tsx'

const HEADERS = ['Folio', 'Cliente', 'Vehículo', 'Placas', 'Estado', 'Ingreso', 'Entrega prometida']
const ANY_STATUS = ''
const STATUS_OPTIONS = [{ value: ANY_STATUS, label: 'Todos' }, ...ORDER_STATUSES]

/** The orders of the workshop, newest first, searchable by folio, customer name or plates. */
export function OrdersPage() {
  const { key } = useLocation()
  const [params] = useSearchParams()

  // Each search from the header is a new visit, so the list starts over with its text.
  return <OrdersList key={key} search={params.get('q') ?? ''} />
}

function OrdersList({ search }: { search: string }) {
  const [query, setQuery] = useState({ ...FIRST_PAGE, q: search })
  const [statusChoice, setStatusChoice] = useState(ANY_STATUS)
  const status = ORDER_STATUSES.find((known) => known.value === statusChoice)?.value
  const list = useLoaded(`${query.place.join()} ${statusChoice} ${query.q}`, () =>
    api.GET('/api/v1/orders', {
      params: { query: status ? { ...pageParams(query), status } : pageParams(query) },
    }),
  )
  const page = list.state?.data

  function filterBy(choice: string) {
    setStatusChoice(choice)
    setQuery({ ...FIRST_PAGE, q: query.q })
  }

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Órdenes"
        description="Todos los vehículos que han entrado al taller, del más nuevo al más viejo."
        action={
          <Link to="/orders/new" className={BUTTON_PRIMARY}>
            <Plus aria-hidden="true" className="size-4" />
            Nueva orden
          </Link>
        }
      />

      <div className={TOOLBAR}>
        <SearchBox
          label="Buscar órdenes"
          example="Folio, cliente o placas"
          initialText={search}
          onSearch={(q) => setQuery({ ...FIRST_PAGE, q })}
        />
        <SelectField label="Estado" value={statusChoice} onChange={filterBy} options={STATUS_OPTIONS} />
      </div>

      {list.state === null ? <LoadingScreen /> : null}
      <ErrorAlert message={list.state?.error} />
      {page?.items.length === 0 ? (
        <EmptyState Icon={ClipboardList}>No hay órdenes para mostrar.</EmptyState>
      ) : null}
      {page?.items.length ? (
        <DataTable headers={HEADERS}>
          {page.items.map((order) => (
            <tr key={order.id} className={TABLE_ROW}>
              <td className={TABLE_CELL}>
                <Link to={`/orders/${order.id}`} className={LINK}>
                  {folioLabel(order.folio_number)}
                </Link>
              </td>
              <td className={TABLE_CELL}>{order.customer.name}</td>
              <td className={TABLE_CELL}>
                {order.vehicle.brand} {order.vehicle.model}
              </td>
              <td className={TABLE_CELL}>
                <Plates value={order.vehicle.plates} />
              </td>
              <td className={TABLE_CELL}>
                <OrderStatusBadge status={order.status} />
              </td>
              <td className={`${TABLE_CELL} text-ink-muted`}>{formatMoment(order.received_at)}</td>
              <td className={TABLE_CELL}>{formatMoment(order.promised_at)}</td>
            </tr>
          ))}
        </DataTable>
      ) : null}
      {page ? (
        <Pager
          place={query.place}
          page={page}
          outdated={list.outdated}
          onChange={(place) => setQuery({ q: query.q, place })}
        />
      ) : null}
    </section>
  )
}
