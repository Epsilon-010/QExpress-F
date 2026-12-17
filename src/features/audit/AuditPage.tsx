import { History } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { AuditEntry } from '../../shared/api/types.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { DataTable, ErrorAlert, TABLE_CELL, TABLE_ROW, TABLE_TEXT_CELL } from '../../shared/ui/DataTable.tsx'
import { Pager } from '../../shared/ui/ListControls.tsx'
import { FIRST_PLACE, LONGEST_PAGE, placeParams } from '../../shared/ui/listQuery.ts'
import { EmptyState } from '../../shared/ui/EmptyState.tsx'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { PageHeader } from '../../shared/ui/PageHeader.tsx'
import { SelectField } from '../../shared/ui/SelectField.tsx'
import { LINK, TOOLBAR } from '../../shared/ui/styles.ts'
import { folioLabel, formatMoment } from '../orders/orderLabels.ts'
import { actionLabel, AUDIT_ACTIONS, changeLines, ENTITY_OPTIONS, entityLabel } from './auditRules.ts'

const HEADERS = ['Fecha', 'Usuario', 'Acción', 'Registro', 'Orden', 'Cambios']
const ANY = { value: '', label: 'Todos' }
const ACTION_OPTIONS = [{ value: '', label: 'Todas' }, ...AUDIT_ACTIONS]
const RECORD_OPTIONS = [ANY, ...ENTITY_OPTIONS]
const NO_FILTERS = { user: '', action: '', entity: '' }

/** Every change made in the system, newest first. `?order=<id>` keeps only the changes of one order. */
export function AuditPage() {
  const [params] = useSearchParams()
  const orderId = params.get('order') ?? ''

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title="Bitácora" description="Quién cambió qué y cuándo, lo más nuevo primero." />
      {orderId ? (
        <p className="flex flex-wrap gap-x-3">
          <span>Solo los cambios de una orden.</span>
          <Link to="/audit" className={LINK}>
            Ver toda la bitácora
          </Link>
        </p>
      ) : null}
      {/* Another order is another list: it starts on its first page and without filters. */}
      <AuditLog key={orderId} orderId={orderId} />
    </section>
  )
}

function AuditLog({ orderId }: { orderId: string }) {
  const [filters, setFilters] = useState(NO_FILTERS)
  const [place, setPlace] = useState(FIRST_PLACE)
  const users = useLoaded('users', () =>
    api.GET('/api/v1/users', { params: { query: { limit: LONGEST_PAGE } } }),
  )
  const action = AUDIT_ACTIONS.find((known) => known.value === filters.action)?.value
  const list = useLoaded(`${place.join()} ${filters.user} ${filters.action} ${filters.entity}`, () =>
    api.GET('/api/v1/audit-log', {
      params: {
        query: {
          ...placeParams(place),
          ...(orderId ? { order_id: orderId } : {}),
          ...(filters.user ? { user_id: filters.user } : {}),
          ...(action ? { action } : {}),
          ...(filters.entity ? { entity_type: filters.entity } : {}),
        },
      },
    }),
  )
  const page = list.state?.data
  const userOptions = [
    ANY,
    ...(users.state?.data?.items ?? []).map((user) => ({ value: user.id, label: user.name })),
  ]

  function filterBy(change: Partial<typeof NO_FILTERS>) {
    setFilters({ ...filters, ...change })
    setPlace(FIRST_PLACE)
  }

  return (
    <>
      <div className={TOOLBAR}>
        <SelectField
          label="Usuario"
          value={filters.user}
          onChange={(user) => filterBy({ user })}
          options={userOptions}
        />
        <SelectField
          label="Acción"
          value={filters.action}
          onChange={(chosen) => filterBy({ action: chosen })}
          options={ACTION_OPTIONS}
        />
        <SelectField
          label="Registro"
          value={filters.entity}
          onChange={(entity) => filterBy({ entity })}
          options={RECORD_OPTIONS}
        />
      </div>
      <ErrorAlert message={users.state?.error} />

      {list.state === null ? <LoadingScreen /> : null}
      <ErrorAlert message={list.state?.error} />
      {page?.items.length === 0 ? <EmptyState Icon={History}>No hay cambios para mostrar.</EmptyState> : null}
      {page?.items.length ? (
        <DataTable headers={HEADERS}>
          {page.items.map((entry) => (
            <EntryRow key={entry.id} entry={entry} names={page.names} />
          ))}
        </DataTable>
      ) : null}
      {page ? <Pager place={place} page={page} outdated={list.outdated} onChange={setPlace} /> : null}
    </>
  )
}

function EntryRow({ entry, names }: { entry: AuditEntry; names: Record<string, string> }) {
  const name = names[entry.entity_id]

  return (
    <tr className={`${TABLE_ROW} align-top`}>
      <td className={TABLE_CELL}>{formatMoment(entry.created_at)}</td>
      <td className={TABLE_CELL}>{entry.user_name}</td>
      <td className={TABLE_CELL}>{actionLabel(entry.action)}</td>
      <td className={TABLE_TEXT_CELL}>
        {name === undefined ? entityLabel(entry.entity_type) : `${entityLabel(entry.entity_type)}: ${name}`}
      </td>
      <td className={TABLE_CELL}>
        {entry.order_id === null || entry.folio_number === null ? (
          '—'
        ) : (
          <Link to={`/orders/${entry.order_id}`} className={LINK}>
            {folioLabel(entry.folio_number)}
          </Link>
        )}
      </td>
      <td className={TABLE_TEXT_CELL}>
        <ul>
          {changeLines(entry, names).map((line) => (
            <li key={line.field} className="break-words">
              {line.text}
            </li>
          ))}
        </ul>
      </td>
    </tr>
  )
}
