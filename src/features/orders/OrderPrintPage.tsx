import { Link, useParams } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { Order } from '../../shared/api/types.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { BUTTON_PRIMARY, LINK } from '../../shared/ui/styles.ts'
import { folioLabel } from './orderLabels.ts'
import { OrderPaper } from './OrderPaper.tsx'

/** The order as the paper form, ready for the print dialog of the browser. */
export function OrderPrintPage() {
  const { orderId = '' } = useParams()
  const { state } = useLoaded(orderId, () =>
    api.GET('/api/v1/orders/{order_id}', { params: { path: { order_id: orderId } } }),
  )

  return (
    <section className="flex flex-col gap-4 print:block">
      <Link to={`/orders/${orderId}`} className={`${LINK} self-start print:hidden`}>
        Volver a la orden
      </Link>
      {state === null ? <LoadingScreen /> : <ErrorAlert message={state.error} />}
      {state?.data ? <PrintableOrder key={state.data.id} order={state.data} /> : null}
    </section>
  )
}

function PrintableOrder({ order }: { order: Order }) {
  const { state } = useLoaded(order.id, () => api.GET('/api/v1/inventory-concepts'))

  if (state === null) return <LoadingScreen />
  if (state.data === null) return <ErrorAlert message={state.error} />

  return (
    <>
      {/* The browser offers the title as the name of the PDF. */}
      <title>{`Orden ${folioLabel(order.folio_number)}`}</title>
      <button
        type="button"
        onClick={() => window.print()}
        className={`${BUTTON_PRIMARY} self-start print:hidden`}
      >
        Imprimir
      </button>
      <div className="overflow-x-auto print:overflow-visible">
        <OrderPaper order={order} concepts={state.data.items} />
      </div>
    </>
  )
}
