import { CarFront, CircleCheck, ClockAlert, type LucideIcon, MessageCircleQuestion } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { Link } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { OrderListItem, OrderStatus } from '../../shared/api/types.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { LINK, PANEL, SECTION_TITLE } from '../../shared/ui/styles.ts'
import { folioLabel, formatMoment, ORDER_STATUSES } from '../orders/orderLabels.ts'
import { OrderStatusBadge } from '../orders/OrderStatusBadge.tsx'
import { isClosed, takesNotice } from '../orders/orderStatusRules.ts'
import { arrivalsByDay, isLate, nextDeliveries } from './dashboardRules.ts'

/**
 * The most orders the backend gives in one page. The totals of the stages are exact; the late orders, the
 * next deliveries and the arrivals are read from these pages, so beyond this many they would fall short.
 */
const MOST_ORDERS = 100
const ORDERS_PER_STAGE = 3
const DELIVERIES_SHOWN = 6

const OPEN_STATUSES = ORDER_STATUSES.filter(({ value }) => !isClosed(value))

/** The color of each stage, from black to the red of the brand as the vehicle gets closer to its delivery. */
const STAGE_COLORS = ['bg-stage-1', 'bg-stage-2', 'bg-stage-3', 'bg-stage-4', 'bg-stage-5', 'bg-stage-6']

interface Stage {
  status: OrderStatus
  label: string
  /** Every order in the stage, not only the ones in `orders`. */
  total: number
  orders: OrderListItem[]
}

interface Board {
  stages: Stage[]
  /** The newest orders in any status, also the closed ones. */
  recent: OrderListItem[]
  /** When it was read. */
  now: Date
}

/** One read per open status, so each stage has its real total, and one of the newest orders. */
async function readBoard(): Promise<{ data?: Board; error?: unknown }> {
  const readOrders = (status?: OrderStatus) =>
    api.GET('/api/v1/orders', {
      params: { query: status ? { status, limit: MOST_ORDERS } : { limit: MOST_ORDERS } },
    })
  const [recent, ...pages] = await Promise.all([
    readOrders(),
    ...OPEN_STATUSES.map(({ value }) => readOrders(value)),
  ])
  if (!recent.data) return { error: recent.error }

  const stages: Stage[] = []
  for (const [place, { value, label }] of OPEN_STATUSES.entries()) {
    const page = pages[place]
    if (!page?.data) return { error: page?.error }
    stages.push({ status: value, label, total: page.data.total, orders: page.data.items })
  }
  return { data: { stages, recent: recent.data.items, now: new Date() } }
}

/** What is going on in the workshop right now. */
export function Dashboard() {
  const { state } = useLoaded('board', readBoard)

  if (state === null) return <LoadingScreen />
  if (state.data === null) return <ErrorAlert message={state.error} />
  return <BoardPanels board={state.data} />
}

function BoardPanels({ board: { stages, recent, now } }: { board: Board }) {
  const orders = stages.flatMap((stage) => stage.orders)
  const late = orders.filter((order) => isLate(order, now)).length
  const totalOf = (counts: (status: OrderStatus) => boolean) =>
    stages.reduce((sum, stage) => (counts(stage.status) ? sum + stage.total : sum), 0)

  return (
    <>
      <dl className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Figure label="En el taller" value={totalOf(() => true)} Icon={CarFront} tone="bg-ink/6 text-ink" />
        <Figure
          label="Esperando autorización"
          value={totalOf((status) => status === 'awaiting_approval')}
          Icon={MessageCircleQuestion}
          tone="bg-stage-3/10 text-stage-3"
        />
        <Figure
          label="Listos para entregar"
          value={totalOf(takesNotice)}
          Icon={CircleCheck}
          tone="bg-ok/10 text-ok"
        />
        <Figure label="Entregas atrasadas" value={late} Icon={ClockAlert} tone="bg-danger/10 text-danger" />
      </dl>

      <Panel title="Órdenes por estado" aside={<AllOrders />}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
          {stages.map((stage, place) => (
            <StageColumn key={stage.status} stage={stage} color={STAGE_COLORS[place] ?? 'bg-accent'} />
          ))}
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <Panel title="Próximas entregas">
          <Deliveries orders={nextDeliveries(orders)} now={now} />
        </Panel>
        <Panel title="Vehículos recibidos en los últimos 7 días">
          <Arrivals days={arrivalsByDay(recent, now)} />
        </Panel>
      </div>
    </>
  )
}

const AllOrders = () => (
  <Link to="/orders" className={`${LINK} text-sm`}>
    Ver todas
  </Link>
)

interface FigureProps {
  label: string
  value: number
  Icon: LucideIcon
  /** The soft background and the color of the icon. */
  tone: string
}

function Figure({ label, value, Icon, tone }: FigureProps) {
  const id = useId()

  return (
    <div className={`${PANEL} flex items-center gap-4 p-4 sm:p-5`}>
      <span className={`${tone} hidden size-12 shrink-0 items-center justify-center rounded-full sm:flex`}>
        <Icon aria-hidden="true" className="size-6" />
      </span>
      <div>
        <dt id={id} className="text-sm text-ink-muted">
          {label}
        </dt>
        <dd aria-labelledby={id} className="text-2xl font-semibold">
          {value}
        </dd>
      </div>
    </div>
  )
}

function Panel({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  const id = useId()

  return (
    <section aria-labelledby={id} className={`${PANEL} flex flex-col gap-4 p-5`}>
      <div className="flex items-center justify-between gap-4">
        <h2 id={id} className={SECTION_TITLE}>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

function StageColumn({ stage, color }: { stage: Stage; color: string }) {
  const id = useId()
  const shown = stage.orders.slice(0, ORDERS_PER_STAGE)
  const hidden = stage.total - shown.length

  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3 rounded-xl bg-canvas p-3">
      <div className="flex items-center gap-2 px-1">
        <span className={`${color} size-2.5 shrink-0 rounded-full`} />
        <h3 id={id} className="truncate text-sm font-medium">
          {stage.label}
        </h3>
        <p className="ml-auto text-sm font-semibold">
          {stage.total}
          <span className="sr-only">{stage.total === 1 ? ' orden' : ' órdenes'}</span>
        </p>
      </div>
      <ul className="flex flex-col gap-2">
        {shown.map((order) => (
          <li key={order.id}>
            <Link
              to={`/orders/${order.id}`}
              className="block rounded-lg bg-surface px-3 py-2 text-sm transition-colors hover:bg-ink/6"
            >
              <span className="block truncate font-medium">
                {order.vehicle.brand} {order.vehicle.model}
              </span>
              <span className="block truncate text-xs text-ink-muted">
                {folioLabel(order.folio_number)}, {order.customer.name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 ? <p className="px-1 text-xs text-ink-muted">y {hidden} más</p> : null}
      {stage.total === 0 ? <p className="px-1 text-xs text-ink-muted">Sin órdenes</p> : null}
    </section>
  )
}

function Deliveries({ orders, now }: { orders: readonly OrderListItem[]; now: Date }) {
  if (orders.length === 0) {
    return <p className="text-sm text-ink-muted">Ninguna orden en curso tiene fecha de entrega prometida.</p>
  }
  return (
    <ul className="divide-y divide-line">
      {orders.slice(0, DELIVERIES_SHOWN).map((order) => (
        <li key={order.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm">
          <div className="min-w-0 flex-1 basis-48">
            <Link to={`/orders/${order.id}`} className={LINK}>
              {folioLabel(order.folio_number)}
            </Link>{' '}
            <span className="font-medium">
              {order.vehicle.brand} {order.vehicle.model}
            </span>
            <span className="block truncate text-ink-muted">{order.customer.name}</span>
          </div>
          <OrderStatusBadge status={order.status} />
          <p className={isLate(order, now) ? 'font-medium text-danger' : 'text-ink-muted'}>
            {isLate(order, now) ? 'Atrasada: ' : ''}
            {formatMoment(order.promised_at)}
          </p>
        </li>
      ))}
    </ul>
  )
}

const WEEKDAY = new Intl.DateTimeFormat('es-MX', { weekday: 'short' })

/** One bar per day with its number on top, so it needs neither an axis nor a legend. */
function Arrivals({ days }: { days: readonly { day: Date; count: number }[] }) {
  const most = Math.max(1, ...days.map(({ count }) => count))

  return (
    <ol className="flex min-h-56 flex-1 gap-3">
      {/* The highest bar stops at 85 %, to leave room for its number. */}
      {days.map(({ day, count }) => (
        <li key={day.getTime()} className="flex flex-1 flex-col-reverse gap-2 text-center text-xs">
          <span className="text-ink-muted">
            {WEEKDAY.format(day)} <span className="block">{day.getDate()}</span>
          </span>
          <span className="flex flex-1 flex-col justify-end gap-1 border-b border-line">
            <span className="font-medium">{count}</span>
            <span
              className="mx-auto w-full max-w-6 rounded-t-md bg-accent"
              style={{ height: `${(count / most) * 85}%` }}
            />
          </span>
        </li>
      ))}
    </ol>
  )
}
