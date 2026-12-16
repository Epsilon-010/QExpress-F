import {
  CalendarClock,
  CarFront,
  ChartPie,
  CircleCheck,
  ClipboardList,
  ClockAlert,
  Columns3,
  MessageCircleQuestion,
  TrendingUp,
} from 'lucide-react'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { OrderListItem, OrderStatus } from '../../shared/api/types.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { EmptyState } from '../../shared/ui/EmptyState.tsx'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { Initials } from '../../shared/ui/NameTag.tsx'
import { SectionCard } from '../../shared/ui/SectionCard.tsx'
import { LINK } from '../../shared/ui/styles.ts'
import { folioLabel, formatMoment, ORDER_STATUSES } from '../orders/orderLabels.ts'
import { OrderStatusBadge } from '../orders/OrderStatusBadge.tsx'
import { isClosed, takesNotice } from '../orders/orderStatusRules.ts'
import { isLate, type Movement, movementsByDay, nextDeliveries } from './dashboardRules.ts'
import { DayBars, Figure, Share } from './Figures.tsx'
import { MovementChart } from './MovementChart.tsx'
import { StageDonut } from './StageDonut.tsx'

/**
 * The most orders the backend gives in one page. The totals of the stages are exact; the late orders, the
 * next deliveries and the vehicles per day are read from these pages, so beyond this many they would fall short.
 */
const MOST_ORDERS = 100
const ORDERS_PER_STAGE = 3
const ROWS_SHOWN = 5

const OPEN_STATUSES = ORDER_STATUSES.filter(({ value }) => !isClosed(value))

/** The color of each stage, for what is drawn with the current color. */
const STAGE_COLORS = [
  'text-stage-1',
  'text-stage-2',
  'text-stage-3',
  'text-stage-4',
  'text-stage-5',
  'text-stage-6',
]

interface Stage {
  status: OrderStatus
  label: string
  color: string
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
    const { total, items } = page.data
    stages.push({ status: value, label, color: STAGE_COLORS[place] ?? '', total, orders: items })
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
  const promised = nextDeliveries(orders)

  return (
    <>
      <Figures stages={stages} recent={recent} late={late} promised={promised.length} now={now} />

      <div className="grid gap-4 xl:grid-cols-[4fr_3fr]">
        <Movements orders={recent} now={now} />
        <SectionCard title="Órdenes por estado" Icon={ChartPie}>
          <StageDonut slices={stages} />
        </SectionCard>
      </div>

      <SectionCard
        title="Vehículos en cada etapa"
        Icon={Columns3}
        description="Elige un vehículo para abrir su orden."
        action={<AllOrders />}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
          {stages.map((stage) => (
            <StageColumn key={stage.status} stage={stage} />
          ))}
        </div>
      </SectionCard>

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard title="Próximas entregas" Icon={CalendarClock}>
          {promised.length === 0 ? (
            <EmptyState Icon={CalendarClock}>
              Ninguna orden en curso tiene fecha de entrega prometida.
            </EmptyState>
          ) : (
            <OrderRows orders={promised} moment="promised_at" now={now} />
          )}
        </SectionCard>
        <SectionCard title="Órdenes recientes" Icon={ClipboardList} action={<AllOrders />}>
          {recent.length === 0 ? (
            <EmptyState Icon={ClipboardList}>Todavía no hay órdenes.</EmptyState>
          ) : (
            <OrderRows orders={recent} moment="received_at" now={now} />
          )}
        </SectionCard>
      </div>
    </>
  )
}

const AllOrders = () => (
  <Link to="/orders" className={`${LINK} text-sm`}>
    Ver todas
  </Link>
)

interface FiguresProps {
  stages: readonly Stage[]
  recent: readonly OrderListItem[]
  late: number
  /** The orders still to finish that have a promised date. */
  promised: number
  now: Date
}

function Figures({ stages, recent, late, promised, now }: FiguresProps) {
  const week = movementsByDay(recent, 'received_at', 7, now)
  const today = week.at(-1)?.count ?? 0
  const totalOf = (counts: (status: OrderStatus) => boolean) =>
    stages.reduce((sum, stage) => (counts(stage.status) ? sum + stage.total : sum), 0)
  const open = totalOf(() => true)
  const waiting = totalOf((status) => status === 'awaiting_approval')
  const ready = totalOf(takesNotice)

  return (
    <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Figure
        label="En el taller"
        value={open}
        note={today === 1 ? '1 recibido hoy' : `${today} recibidos hoy`}
        Icon={CarFront}
        tone="bg-accent text-accent-ink"
        main
      >
        <DayBars days={week} />
      </Figure>
      <Figure
        label="Esperando autorización"
        value={waiting}
        note={`de ${open} en el taller`}
        Icon={MessageCircleQuestion}
        tone="bg-stage-3/15 text-danger"
      >
        <Share value={waiting} whole={open} color="text-stage-3" />
      </Figure>
      <Figure
        label="Listos para entregar"
        value={ready}
        note={`de ${open} en el taller`}
        Icon={CircleCheck}
        tone="bg-ok/10 text-ok"
      >
        <Share value={ready} whole={open} color="text-ok" />
      </Figure>
      <Figure
        label="Entregas atrasadas"
        value={late}
        note={`de ${promised} con fecha prometida`}
        Icon={ClockAlert}
        tone="bg-accent/10 text-accent"
      >
        <Share value={late} whole={promised} color="text-accent" />
      </Figure>
    </dl>
  )
}

const MOVEMENTS: readonly { value: Movement; label: string }[] = [
  { value: 'received_at', label: 'Recibidos' },
  { value: 'delivered_at', label: 'Entregados' },
]
const PERIODS: readonly { value: number; label: string }[] = [
  { value: 7, label: '7 días' },
  { value: 14, label: '14 días' },
]

function Movements({ orders, now }: { orders: readonly OrderListItem[]; now: Date }) {
  const [movement, setMovement] = useState<Movement>('received_at')
  const [length, setLength] = useState(7)
  const days = movementsByDay(orders, movement, length, now)
  const total = days.reduce((sum, { count }) => sum + count, 0)
  const verb = movement === 'received_at' ? 'Recibidos' : 'Entregados'

  return (
    <SectionCard
      title="Vehículos por día"
      Icon={TrendingUp}
      description={`${verb} en los últimos ${length} días: ${total}`}
      action={
        <div className="flex flex-wrap gap-2">
          <Switch label="Qué contar" value={movement} choices={MOVEMENTS} onChange={setMovement} />
          <Switch label="Periodo" value={length} choices={PERIODS} onChange={setLength} />
        </div>
      }
    >
      <MovementChart label={`${verb} por día`} days={days} />
    </SectionCard>
  )
}

interface SwitchProps<V extends string | number> {
  label: string
  value: V
  choices: readonly { value: V; label: string }[]
  onChange: (value: V) => void
}

/** The ways of looking at the same chart. */
function Switch<V extends string | number>({ label, value, choices, onChange }: SwitchProps<V>) {
  return (
    <fieldset
      aria-label={label}
      className="flex rounded-full bg-raised p-1 text-[0.8125rem] font-medium whitespace-nowrap"
    >
      {choices.map((choice) => (
        <button
          key={choice.value}
          type="button"
          aria-pressed={choice.value === value}
          onClick={() => onChange(choice.value)}
          className="min-h-8 cursor-pointer rounded-full px-3.5 text-ink-muted max-lg:min-h-10 transition-colors hover:text-ink aria-pressed:bg-ink aria-pressed:text-surface"
        >
          {choice.label}
        </button>
      ))}
    </fieldset>
  )
}

function StageColumn({ stage }: { stage: Stage }) {
  const id = useId()
  const shown = stage.orders.slice(0, ORDERS_PER_STAGE)
  const hidden = stage.total - shown.length

  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3 rounded-xl bg-canvas p-3">
      <div className="flex items-center gap-2 px-1">
        <span className={`${stage.color} size-2.5 shrink-0 rounded-full bg-current`} />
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

interface OrderRowsProps {
  orders: readonly OrderListItem[]
  /** The date each row shows. */
  moment: 'promised_at' | 'received_at'
  now: Date
}

function OrderRows({ orders, moment, now }: OrderRowsProps) {
  return (
    <ul className="divide-y divide-line">
      {orders.slice(0, ROWS_SHOWN).map((order) => (
        <li key={order.id} className="flex items-center gap-3 py-3 text-sm first:pt-0 last:pb-0">
          <Initials name={order.customer.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate">
              <Link to={`/orders/${order.id}`} className={LINK}>
                {folioLabel(order.folio_number)}
              </Link>{' '}
              <span className="font-medium">
                {order.vehicle.brand} {order.vehicle.model}
              </span>
            </p>
            <p className="truncate text-ink-muted">{order.customer.name}</p>
            {moment === 'promised_at' && isLate(order, now) ? (
              <p className="text-xs font-medium text-danger">Atrasada: {formatMoment(order.promised_at)}</p>
            ) : (
              <p className="text-xs text-ink-muted">
                {moment === 'promised_at' ? 'Entrega' : 'Ingreso'}: {formatMoment(order[moment])}
              </p>
            )}
          </div>
          <OrderStatusBadge status={order.status} />
        </li>
      ))}
    </ul>
  )
}
