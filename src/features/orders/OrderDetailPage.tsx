import { CarFront, ClipboardList, History, Printer, SquarePen } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { Order } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { DataList } from '../../shared/ui/DataList.tsx'
import { changedText, textOrDash } from '../../shared/ui/fieldRules.ts'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  ICON_TILE,
  LINK,
  PAGE_TITLE,
  ROW_BUTTON,
} from '../../shared/ui/styles.ts'
import { SectionCard } from '../../shared/ui/SectionCard.tsx'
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
  ['Teléfono del cliente', textOrDash(order.customer.phone)],
  ['Dirección', textOrDash(order.customer.address)],
  ['C.P.', textOrDash(order.customer.postal_code)],
  ['RFC', textOrDash(order.customer.rfc)],
  ['Vehículo', `${order.vehicle.brand} ${order.vehicle.model}`],
  ['Tipo', textOrDash(order.vehicle.type)],
  ['Color del vehículo', textOrDash(order.vehicle.color)],
  ['Placas', textOrDash(order.vehicle.plates)],
  ['N.º de serie', textOrDash(order.vehicle.vin)],
  ['N.º de motor', textOrDash(order.vehicle.engine_number)],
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

/** The parts of the page below the status, in order, to jump to each. */
const PARTS: readonly { place: string; label: string }[] = [
  { place: 'datos', label: 'Datos' },
  { place: 'inventario', label: 'Inventario' },
  { place: 'danos', label: 'Daños' },
  { place: 'trabajos', label: 'Trabajos' },
  { place: 'aviso', label: 'Aviso' },
  { place: 'pagos', label: 'Pagos' },
  { place: 'seguimiento', label: 'Seguimiento' },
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
      <Link to="/orders" className={`${LINK} -my-2.5 self-start py-2.5 text-sm`}>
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
      <div className="on-dark flex flex-wrap items-center justify-between gap-5 rounded-2xl p-5 sm:p-6">
        <div className="flex min-w-0 items-center gap-4">
          <span className={`${ICON_TILE} size-14 bg-accent text-accent-ink max-sm:hidden`}>
            <CarFront aria-hidden="true" className="size-7" />
          </span>
          <div className="flex min-w-0 flex-col items-start gap-1">
            <h1 className={PAGE_TITLE}>Orden {folioLabel(order.folio_number)}</h1>
            <p className="text-ink-muted">
              {[order.vehicle.brand, order.vehicle.model, order.vehicle.plates].filter(Boolean).join(' ')}, de{' '}
              {order.customer.name}
            </p>
            {user.role === 'admin' ? (
              <Link to={`/audit?order=${order.id}`} className="text-sm underline underline-offset-4">
                Ver bitácora de la orden
              </Link>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link to={`/orders/${order.id}/print`} className={BUTTON_SECONDARY}>
            <Printer aria-hidden="true" className="size-4" />
            Imprimir orden
          </Link>
          {open && !editing ? (
            <button type="button" onClick={() => show(true)} className={BUTTON_PRIMARY}>
              <SquarePen aria-hidden="true" className="size-4" />
              Editar recepción
            </button>
          ) : null}
        </div>
      </div>

      <nav
        aria-label="Partes de la orden"
        className="sticky top-0 z-30 -mx-4 -my-2 flex gap-2 overflow-x-auto bg-canvas px-4 py-2 sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:px-0 lg:py-1"
      >
        {PARTS.map(({ place, label }) => (
          <a key={place} href={`#${place}`} className={`${ROW_BUTTON} bg-surface`}>
            {label}
          </a>
        ))}
      </nav>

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

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <OrderStatusPanel
          orderId={order.id}
          status={order.status}
          unfinishedWork={order.work_items.some((item) => isUnfinished(item.status))}
          onChanged={onChanged}
        />
        <OrderTrackingLink
          orderId={order.id}
          link={order.tracking_link}
          phone={order.notify_phone ?? order.customer.phone}
          onChanged={onChanged}
        />
      </div>

      <SectionCard id="datos" title="Datos de la orden" Icon={ClipboardList}>
        <DataList entries={orderData(order)} />
      </SectionCard>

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

      <SectionCard id="seguimiento" title="Seguimiento" Icon={History}>
        <ol aria-label="Seguimiento" className="flex flex-col border-l-2 border-line text-sm">
          {order.status_history.map((step) => (
            <li
              key={step.id}
              className="relative py-2 pl-5 before:absolute before:top-3 before:-left-[7px] before:size-3 before:rounded-full before:border-2 before:border-surface before:bg-field-line last:font-medium last:before:bg-accent"
            >
              {[statusLabel(step.to_status), formatMoment(step.changed_at), step.changed_by_name, step.note]
                .filter(Boolean)
                .join(' · ')}
            </li>
          ))}
        </ol>
      </SectionCard>
    </>
  )
}
