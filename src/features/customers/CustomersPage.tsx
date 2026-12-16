import { Plus, UserRoundPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { Customer } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import {
  DataTable,
  ErrorAlert,
  TABLE_ACTIONS_CELL,
  TABLE_CELL,
  TABLE_ROW,
} from '../../shared/ui/DataTable.tsx'
import { Initials } from '../../shared/ui/NameTag.tsx'
import { changedText, filledText, textOrDash } from '../../shared/ui/fieldRules.ts'
import { Pager, SearchBox } from '../../shared/ui/ListControls.tsx'
import { FIRST_PAGE, pageParams } from '../../shared/ui/listQuery.ts'
import { EmptyState } from '../../shared/ui/EmptyState.tsx'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { PageHeader } from '../../shared/ui/PageHeader.tsx'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import { BUTTON_PRIMARY, LINK, ROW_BUTTON, TOOLBAR } from '../../shared/ui/styles.ts'
import { TextForm } from '../../shared/ui/TextForm.tsx'
import {
  CUSTOMER_FIELDS,
  type CustomerFormValues,
  EMPTY_CUSTOMER_FORM,
  customerFormValues,
  validateCustomerForm,
} from './customerFormRules.ts'

type Panel = { kind: 'closed' } | { kind: 'create' } | { kind: 'edit'; customer: Customer }

const CLOSED: Panel = { kind: 'closed' }
const HEADERS = ['Nombre', 'Teléfono', 'RFC', 'Acciones']

export function CustomersPage() {
  const [query, setQuery] = useState(FIRST_PAGE)
  const [panel, setPanel] = useState<Panel>(CLOSED)
  const change = useChange()
  const list = useLoaded(`${query.offset} ${query.q}`, () =>
    api.GET('/api/v1/customers', { params: { query: pageParams(query) } }),
  )
  const page = list.state?.data

  function open(next: Panel) {
    change.clearError()
    setPanel(next)
  }

  async function create(values: CustomerFormValues) {
    const { name, phone, ...optional } = values
    const body = { name, phone, ...filledText(optional) }
    if (!(await change.send(() => api.POST('/api/v1/customers', { body })))) return
    setPanel(CLOSED)
    list.reload()
  }

  async function update(customer: Customer, values: CustomerFormValues) {
    const body = changedText(customer, values)
    if (Object.keys(body).length > 0) {
      const accepted = await change.send(
        () =>
          api.PATCH('/api/v1/customers/{customer_id}', {
            params: { path: { customer_id: customer.id } },
            body,
          }),
        customer.id,
      )
      if (!accepted) return
      list.reload()
    }
    setPanel(CLOSED)
  }

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Clientes"
        description="Las personas y empresas que traen sus vehículos."
        action={
          panel.kind === 'closed' ? (
            <button type="button" onClick={() => open({ kind: 'create' })} className={BUTTON_PRIMARY}>
              <Plus aria-hidden="true" className="size-4" />
              Nuevo cliente
            </button>
          ) : null
        }
      />

      {panel.kind === 'create' ? (
        <PanelSection title="Nuevo cliente" Icon={UserRoundPlus}>
          <TextForm
            fields={CUSTOMER_FIELDS}
            initialValues={EMPTY_CUSTOMER_FORM}
            validate={validateCustomerForm}
            saving={change.saving}
            onSubmit={(values) => void create(values)}
            onCancel={() => open(CLOSED)}
          />
        </PanelSection>
      ) : null}

      {panel.kind === 'edit' ? (
        <PanelSection key={panel.customer.id} title="Editar cliente">
          <TextForm
            fields={CUSTOMER_FIELDS}
            initialValues={customerFormValues(panel.customer)}
            validate={validateCustomerForm}
            saving={change.saving}
            onSubmit={(values) => void update(panel.customer, values)}
            onCancel={() => open(CLOSED)}
          />
        </PanelSection>
      ) : null}

      <ErrorAlert message={change.error} />

      <div className={TOOLBAR}>
        <SearchBox
          label="Buscar clientes"
          example="Nombre, teléfono o RFC"
          onSearch={(q) => setQuery({ q, offset: 0 })}
        />
      </div>

      {list.state === null ? <LoadingScreen /> : null}
      <ErrorAlert message={list.state?.error} />
      {page?.items.length === 0 ? <EmptyState Icon={Users}>No hay clientes para mostrar.</EmptyState> : null}
      {page?.items.length ? (
        <DataTable headers={HEADERS}>
          {page.items.map((customer) => (
            <tr key={customer.id} className={TABLE_ROW}>
              <td className={TABLE_CELL}>
                <span className="flex items-center gap-3">
                  <Initials name={customer.name} />
                  <Link to={`/customers/${customer.id}`} className={LINK}>
                    {customer.name}
                  </Link>
                </span>
              </td>
              <td className={TABLE_CELL}>{customer.phone}</td>
              <td className={TABLE_CELL}>{textOrDash(customer.rfc)}</td>
              <td className={TABLE_ACTIONS_CELL}>
                <button
                  type="button"
                  aria-label={`Editar ${customer.name}`}
                  disabled={change.busyId === customer.id}
                  onClick={() => open({ kind: 'edit', customer })}
                  className={ROW_BUTTON}
                >
                  Editar
                </button>
              </td>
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
