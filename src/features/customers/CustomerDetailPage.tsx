import { Link, useParams } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { Customer } from '../../shared/api/types.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { textOrDash } from '../../shared/ui/fieldRules.ts'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { BUTTON_PRIMARY, LINK, PAGE_TITLE } from '../../shared/ui/styles.ts'
import { CustomerVehicles } from '../vehicles/CustomerVehicles.tsx'

const customerData = (customer: Customer): readonly [label: string, value: string][] => [
  ['Teléfono', customer.phone],
  ['Dirección', textOrDash(customer.address)],
  ['Código postal', textOrDash(customer.postal_code)],
  ['RFC', textOrDash(customer.rfc)],
]

/** The data of one customer and, below it, the vehicles that belong to it. */
export function CustomerDetailPage() {
  const { customerId = '' } = useParams()
  const { state } = useLoaded(customerId, () =>
    api.GET('/api/v1/customers/{customer_id}', { params: { path: { customer_id: customerId } } }),
  )

  if (state === null) return <LoadingScreen />

  return (
    <section className="flex flex-col gap-6">
      <Link to="/customers" className={`${LINK} self-start`}>
        Volver a clientes
      </Link>
      <ErrorAlert message={state.error} />
      {state.data ? (
        <>
          <div className="flex items-center justify-between gap-4">
            <h1 className={PAGE_TITLE}>{state.data.name}</h1>
            <Link to={`/orders/new?customer=${state.data.id}`} className={BUTTON_PRIMARY}>
              Nueva orden
            </Link>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-xl bg-surface shadow-xs p-6 md:grid-cols-3 lg:grid-cols-4">
            {customerData(state.data).map(([label, value]) => (
              <div key={label} className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-sm text-ink-muted">{label}</dt>
                <dd className="font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
          <CustomerVehicles key={state.data.id} customerId={state.data.id} />
        </>
      ) : null}
    </section>
  )
}
