import type { OrderStatus } from '../../shared/api/types.ts'
import { Pill, type PillTone } from '../../shared/ui/Pill.tsx'
import { statusLabel } from './orderLabels.ts'

const TONES: Record<OrderStatus, PillTone> = {
  received: 'neutral',
  diagnosing: 'neutral',
  awaiting_approval: 'waiting',
  in_progress: 'active',
  finished: 'ready',
  notified: 'ready',
  delivered: 'neutral',
  cancelled: 'muted',
}

/** The status of an order at a glance: amber waits for the customer, red is being repaired, green is ready. */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Pill tone={TONES[status]}>{statusLabel(status)}</Pill>
}
