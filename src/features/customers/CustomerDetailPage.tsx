import { Plus, UserRound } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { Customer } from '../../shared/api/types.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { textOrDash } from '../../shared/ui/fieldRules.ts'
import { DataList } from '../../shared/ui/DataList.tsx'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { PageHeader } from '../../shared/ui/PageHeader.tsx'
import { SectionCard } from '../../shared/ui/SectionCard.tsx'
import { BUTTON_PRIMARY, LINK } from '../../shared/ui/styles.ts'
import { CustomerVehicles } from '../vehicles/CustomerVehicles.tsx'

const customerData = (customer: Customer): readonly [label: string, value: string][] => [
  ['Teléfono', textOrDash(customer.phone)],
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
      <Link to="/customers" className={`${LINK} -my-2.5 self-start py-2.5`}>
        Volver a clientes
      </Link>
      <ErrorAlert message={state.error} />
      {state.data ? (
        <>
          <PageHeader
            title={state.data.name}
            action={
              <Link to={`/orders/new?customer=${state.data.id}`} className={BUTTON_PRIMARY}>
                <Plus aria-hidden="true" className="size-4" />
                Nueva orden
              </Link>
            }
          />
          <SectionCard title="Datos del cliente" Icon={UserRound}>
            <DataList entries={customerData(state.data)} />
          </SectionCard>
          <CustomerVehicles key={state.data.id} customerId={state.data.id} />
        </>
      ) : null}
    </section>
  )
}
