import type { OrderStatus } from '../../shared/api/types.ts'
import { ORDER_STATUSES } from './orderLabels.ts'

const STEPS = ORDER_STATUSES.filter(({ value }) => value !== 'cancelled')

/** How far the vehicle is on its way out of the workshop. Only a drawing: the page also says the status in words. */
export function OrderSteps({ status }: { status: OrderStatus }) {
  const current = STEPS.findIndex(({ value }) => value === status)
  // A cancelled order left the way, so there is no progress to draw.
  if (current === -1) return null

  return (
    <div aria-hidden="true" className="flex gap-1.5">
      {STEPS.map(({ value, label }, place) => (
        <div key={value} className="flex min-w-0 flex-1 flex-col gap-2 text-center text-xs leading-tight">
          <span className={`h-2 rounded-full ${place <= current ? 'bg-accent' : 'bg-raised'}`} />
          <span
            data-label={label}
            className={`before:content-[attr(data-label)] max-sm:hidden ${place === current ? 'font-semibold' : 'text-ink-muted'}`}
          />
        </div>
      ))}
    </div>
  )
}
