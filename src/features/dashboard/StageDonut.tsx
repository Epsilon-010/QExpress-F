import type { OrderStatus } from '../../shared/api/types.ts'

interface Slice {
  status: OrderStatus
  label: string
  total: number
  /** The class that sets the color, for the ring and for the list. */
  color: string
}

/** The space between two slices, in hundredths of the ring. */
const GAP = 1
const RADIUS = 40

function pointAt(share: number): string {
  const angle = (share / 100) * 2 * Math.PI
  return `${50 + RADIUS * Math.cos(angle)} ${50 + RADIUS * Math.sin(angle)}`
}

/** A piece of the ring, between two shares of it from 0 to 100. */
function arc(from: number, to: number): string {
  return `M${pointAt(from)}A${RADIUS} ${RADIUS} 0 ${to - from > 50 ? 1 : 0} 1 ${pointAt(to)}`
}

/** How the open orders split among the stages. The list next to the ring says every number. */
export function StageDonut({ slices }: { slices: readonly Slice[] }) {
  const total = slices.reduce((sum, slice) => sum + slice.total, 0)
  const filled = slices.filter((slice) => slice.total > 0)
  const shareOf = (count: number) => (count / total) * 100
  const startOf = (place: number) =>
    filled.slice(0, place).reduce((sum, slice) => sum + shareOf(slice.total), 0)

  return (
    <div className="flex flex-1 flex-wrap items-center justify-center gap-x-5 gap-y-5">
      <div className="relative size-40 shrink-0">
        <svg aria-hidden="true" viewBox="0 0 100 100" className="size-full -rotate-90">
          <circle cx="50" cy="50" r={RADIUS} className="fill-none stroke-raised" strokeWidth="15" />
          {filled.length === 1 ? (
            <circle
              cx="50"
              cy="50"
              r={RADIUS}
              strokeWidth="15"
              className={`${filled[0]?.color} fill-none stroke-current`}
            />
          ) : (
            filled.map((slice, place) => (
              <path
                key={slice.status}
                d={arc(startOf(place), startOf(place) + shareOf(slice.total) - GAP)}
                strokeWidth="15"
                className={`${slice.color} fill-none stroke-current`}
              />
            ))
          )}
        </svg>
        <p className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold">{total}</span>
          <span className="text-xs text-ink-muted">{total === 1 ? 'abierta' : 'abiertas'}</span>
        </p>
      </div>
      <ul className="flex min-w-48 flex-1 flex-col gap-2.5 text-sm">
        {slices.map((slice) => (
          <li key={slice.status} className="flex items-center gap-2.5">
            <span className={`${slice.color} size-3 shrink-0 rounded-full bg-current`} />
            <span className="min-w-0 flex-1">{slice.label}</span>
            <span className="font-semibold tabular-nums">{slice.total}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
