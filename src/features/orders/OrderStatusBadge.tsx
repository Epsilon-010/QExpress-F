import type { OrderStatus } from '../../shared/api/types.ts'
import { statusLabel } from './orderLabels.ts'

const NEUTRAL = 'bg-raised text-ink'

const TONES: Record<OrderStatus, string> = {
  received: NEUTRAL,
  diagnosing: NEUTRAL,
  awaiting_approval: 'bg-danger/10 text-danger',
  in_progress: 'bg-accent/10 text-accent-strong',
  finished: 'bg-ok/10 text-ok',
  notified: 'bg-ok/10 text-ok',
  delivered: NEUTRAL,
  cancelled: 'bg-raised text-ink-muted',
}

/** The status of an order at a glance: amber waits for the customer, red is being repaired, green is ready. */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${TONES[status]}`}
    >
      {statusLabel(status)}
    </span>
  )
}
