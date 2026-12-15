import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../shared/api/client.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { DataTable, ErrorAlert, TABLE_CELL, TABLE_ROW } from '../../shared/ui/DataTable.tsx'
import { textOrDash } from '../../shared/ui/fieldRules.ts'
import { Pager, SearchBox } from '../../shared/ui/ListControls.tsx'
import { FIRST_PAGE, pageParams } from '../../shared/ui/listQuery.ts'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { SelectField } from '../../shared/ui/SelectField.tsx'
import { BADGE, BUTTON_PRIMARY, LINK, PAGE_TITLE } from '../../shared/ui/styles.ts'
import { folioLabel, formatMoment, ORDER_STATUSES, statusLabel } from './orderLabels.ts'

const HEADERS = ['Folio', 'Cliente', 'Vehículo', 'Placas', 'Estado', 'Ingreso', 'Entrega prometida']
const ANY_STATUS = ''
const STATUS_OPTIONS = [{ value: ANY_STATUS, label: 'Todos' }, ...ORDER_STATUSES]

/** The orders of the workshop, newest first, searchable by folio, customer name or plates. */
export function OrdersPage() {
  const [query, setQuery] = useState(FIRST_PAGE)
  const [statusChoice, setStatusChoice] = useState(ANY_STATUS)
  const status = ORDER_STATUSES.find((known) => known.value === statusChoice)?.value
  const list = useLoaded(`${query.offset} ${statusChoice} ${query.q}`, () =>
    api.GET('/api/v1/orders', {
      params: { query: status ? { ...pageParams(query), status } : pageParams(query) },
    }),
  )
  const page = list.state?.data

  function filterBy(choice: string) {
    setStatusChoice(choice)
    setQuery({ q: query.q, offset: 0 })
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className={PAGE_TITLE}>Órdenes</h1>
        <Link to="/orders/new" className={BUTTON_PRIMARY}>
          Nueva orden
        </Link>
      </div>

      <div className="flex flex-wrap items-end gap-6">
        <SearchBox label="Buscar órdenes" onSearch={(q) => setQuery({ q, offset: 0 })} />
        <SelectField label="Estado" value={statusChoice} onChange={filterBy} options={STATUS_OPTIONS} />
      </div>

      {list.state === null ? <LoadingScreen /> : null}
      <ErrorAlert message={list.state?.error} />
      {page?.items.length === 0 ? <p className="text-ink-muted">No hay órdenes para mostrar.</p> : null}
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
              <td className={TABLE_CELL}>{textOrDash(order.vehicle.plates)}</td>
              <td className={TABLE_CELL}>
                <span className={BADGE}>{statusLabel(order.status)}</span>
              </td>
              <td className={TABLE_CELL}>{formatMoment(order.received_at)}</td>
              <td className={TABLE_CELL}>{formatMoment(order.promised_at)}</td>
            </tr>
          ))}
        </DataTable>
      ) : null}
      {page ? (
        <Pager
          offset={query.offset}
          shown={page.items.length}
          total={page.total}
          onChange={(offset) => setQuery({ q: query.q, offset })}
        />
      ) : null}
    </section>
  )
}
