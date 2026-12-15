import { type ReactNode, useId, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { Order } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { changedText, textOrDash } from '../../shared/ui/fieldRules.ts'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import { BUTTON_SECONDARY, LINK, PAGE_TITLE, PANEL, SECTION_TITLE } from '../../shared/ui/styles.ts'
import { TextForm } from '../../shared/ui/TextForm.tsx'
import { useCurrentUser } from '../auth/useCurrentUser.ts'
import { OrderDamage } from './OrderDamage.tsx'
import { OrderInventory } from './OrderInventory.tsx'
import { OrderNotice } from './OrderNotice.tsx'
import { OrderPayments } from './OrderPayments.tsx'
import { OrderStatusPanel } from './OrderStatus.tsx'
import { OrderWork } from './OrderWork.tsx'
import { folioLabel, formatMoment, paymentMethodLabel, statusLabel } from './orderLabels.ts'
import { OrderTrackingLink } from './OrderTrackingLink.tsx'
import { isClosed } from './orderStatusRules.ts'
import {
  RECEPTION_FIELDS,
  type ReceptionFormValues,
  receptionBody,
  receptionFormValues,
  validateReceptionForm,
} from './receptionFormRules.ts'
import { isUnfinished } from './workItemRules.ts'

const orderData = (order: Order): readonly [label: string, value: ReactNode][] => [
  ['Estado', statusLabel(order.status)],
  [
    'Cliente',
    <Link key="customer" to={`/customers/${order.customer.id}`} className={LINK}>
      {order.customer.name}
    </Link>,
  ],
  ['Teléfono del cliente', order.customer.phone],
  ['Vehículo', `${order.vehicle.brand} ${order.vehicle.model}`],
  ['Tipo', textOrDash(order.vehicle.type)],
  ['Color del vehículo', textOrDash(order.vehicle.color)],
  ['Placas', textOrDash(order.vehicle.plates)],
  ['N.º de serie', textOrDash(order.vehicle.vin)],
  ['Asesor', order.advisor_name],
  ['Ingreso', formatMoment(order.received_at)],
  ['Entrega prometida', formatMoment(order.promised_at)],
  ['Kilometraje', order.odometer_km === null ? '—' : `${order.odometer_km} km`],
  ['Nivel de gasolina', textOrDash(order.fuel_level)],
  ['Torre', textOrDash(order.tower)],
  ['Color', textOrDash(order.color_tag)],
  ['Teléfono para avisar', textOrDash(order.notify_phone)],
  ['Forma de pago', order.payment_method === null ? '—' : paymentMethodLabel(order.payment_method)],
  ['Notas', textOrDash(order.notes)],
]

/**
 * One service order: its status, the link of the customer, its reception data, the inventory and the damage of the vehicle,
 * the requested work, the notice to the customer, the payments and the steps it went through.
 */
export function OrderDetailPage() {
  const { orderId = '' } = useParams()
  const { state, reload } = useLoaded(orderId, () =>
    api.GET('/api/v1/orders/{order_id}', { params: { path: { order_id: orderId } } }),
  )

  if (state === null) return <LoadingScreen />

  return (
    <section className="flex flex-col gap-6">
      <Link to="/orders" className={`${LINK} self-start text-sm`}>
        Volver a órdenes
      </Link>
      <ErrorAlert message={state.error} />
      {state.data ? <OrderSheet key={state.data.id} order={state.data} onChanged={reload} /> : null}
    </section>
  )
}

function OrderSheet({ order, onChanged }: { order: Order; onChanged: () => void }) {
  const [editing, setEditing] = useState(false)
  const change = useChange()
  const user = useCurrentUser()
  const timelineId = useId()
  const stored = receptionFormValues(order)
  // The backend refuses every change on an order that ended, so the page offers none.
  const open = !isClosed(order.status)

  function show(next: boolean) {
    change.clearError()
    setEditing(next)
  }

  async function update(values: ReceptionFormValues) {
    const changes = changedText(stored, values)
    if (Object.keys(changes).length > 0) {
      const accepted = await change.send(() =>
        api.PATCH('/api/v1/orders/{order_id}', {
          params: { path: { order_id: order.id } },
          body: receptionBody(changes),
        }),
      )
      if (!accepted) return
      onChanged()
    }
    setEditing(false)
  }

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col items-start gap-1">
          <h1 className={PAGE_TITLE}>Orden {folioLabel(order.folio_number)}</h1>
          {user.role === 'admin' ? (
            <Link to={`/audit?order=${order.id}`} className={`${LINK} text-sm`}>
              Ver bitácora de la orden
            </Link>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link to={`/orders/${order.id}/print`} className={BUTTON_SECONDARY}>
            Imprimir orden
          </Link>
          {open && !editing ? (
            <button type="button" onClick={() => show(true)} className={BUTTON_SECONDARY}>
              Editar recepción
            </button>
          ) : null}
        </div>
      </div>

      {editing ? (
        <PanelSection title="Editar recepción">
          <TextForm
            fields={RECEPTION_FIELDS}
            initialValues={stored}
            validate={(values) => validateReceptionForm(values, order)}
            saving={change.saving}
            onSubmit={(values) => void update(values)}
            onCancel={() => show(false)}
          />
        </PanelSection>
      ) : null}
      <ErrorAlert message={change.error} />

      <OrderStatusPanel
        orderId={order.id}
        status={order.status}
        unfinishedWork={order.work_items.some((item) => isUnfinished(item.status))}
        onChanged={onChanged}
      />

      <OrderTrackingLink orderId={order.id} link={order.tracking_link} onChanged={onChanged} />

      <dl className={`${PANEL} grid grid-cols-2 gap-x-6 gap-y-5 p-6 md:grid-cols-3 lg:grid-cols-4`}>
        {orderData(order).map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>

      <OrderInventory orderId={order.id} stored={order.inventory} editable={open} />

      <OrderDamage orderId={order.id} marks={order.damage_marks} editable={open} onChanged={onChanged} />

      <OrderWork
        orderId={order.id}
        items={order.work_items}
        totals={order.totals}
        editable={open}
        onChanged={onChanged}
      />

      <OrderNotice
        orderId={order.id}
        status={order.status}
        notices={order.notifications}
        storage={order.storage}
        onChanged={onChanged}
      />

      <OrderPayments
        orderId={order.id}
        status={order.status}
        agreedMethod={order.payment_method}
        payments={order.payments}
        balance={order.balance}
        onChanged={onChanged}
      />

      <section className={`${PANEL} flex flex-col gap-3 p-6`}>
        <h2 id={timelineId} className={SECTION_TITLE}>
          Seguimiento
        </h2>
        <ol aria-labelledby={timelineId} className="flex flex-col gap-1 text-sm">
          {order.status_history.map((step) => (
            <li key={step.id}>
              {[statusLabel(step.to_status), formatMoment(step.changed_at), step.changed_by_name, step.note]
                .filter(Boolean)
                .join(' · ')}
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}
