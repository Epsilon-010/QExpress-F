import { type DayCount, scaleTop } from './dashboardRules.ts'

const WEEKDAY = new Intl.DateTimeFormat('es-MX', { weekday: 'short' })

/** From this many days on, a phone has room for the label of every other day only. */
const CROWDED = 10

/** A smooth line that never goes past the points it joins, on a box of 100 by 100. */
function linePath(points: readonly { x: number; y: number }[]): string {
  return points
    .map(({ x, y }, place) => {
      const before = points[place - 1]
      if (!before) return `M${x} ${y}`
      const middle = (before.x + x) / 2
      return `C${middle} ${before.y} ${middle} ${y} ${x} ${y}`
    })
    .join('')
}

/**
 * Vehicles per day as an area. Each day is an item of the list a screen reader reads: pointing at it
 * shows its number, and the number of today is always in sight.
 */
export function MovementChart({ label, days }: { label: string; days: readonly DayCount[] }) {
  const top = scaleTop(days)
  const heightOf = (count: number) => (count / top) * 100
  const points = days.map(({ count }, place) => ({
    x: ((place + 0.5) / days.length) * 100,
    y: 100 - heightOf(count),
  }))
  const line = linePath(points)

  return (
    <div className="flex gap-3 pt-9 pb-10">
      <div aria-hidden="true" className="relative h-52 w-5 text-xs text-ink-muted tabular-nums">
        {[top, top / 2, 0].map((value) => (
          <span
            key={value}
            className="absolute right-0 translate-y-1/2"
            style={{ bottom: `${heightOf(value)}%` }}
          >
            {value}
          </span>
        ))}
      </div>
      <div className="relative h-52 min-w-0 flex-1">
        {[100, 50, 0].map((height) => (
          <span
            key={height}
            className="absolute inset-x-0 border-t border-line"
            style={{ bottom: `${height}%` }}
          />
        ))}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          <path d={`${line}L${points.at(-1)?.x} 100L${points[0]?.x} 100Z`} className="fill-accent/10" />
          <path
            d={line}
            className="fill-none stroke-accent stroke-2"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <ol aria-label={label} className="absolute inset-0 flex">
          {days.map(({ day, count }, place) => (
            <li key={day.getTime()} className="group relative flex-1 text-xs">
              <span className="absolute inset-y-0 left-1/2 border-l border-dashed border-field-line opacity-0 group-hover:opacity-100" />
              <span
                className="absolute left-1/2 size-3 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-surface bg-accent opacity-0 group-last:opacity-100 group-hover:opacity-100"
                style={{ bottom: `${heightOf(count)}%` }}
              />
              <span
                className="pointer-events-none absolute left-1/2 z-10 mb-3 -translate-x-1/2 rounded-lg bg-ink px-2.5 py-1 font-semibold whitespace-nowrap text-surface opacity-0 group-last:opacity-100 group-hover:z-20 group-hover:opacity-100"
                style={{ bottom: `${heightOf(count)}%` }}
              >
                <span className="sr-only">
                  {WEEKDAY.format(day)} {day.getDate()}:{' '}
                </span>
                {count}
              </span>
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 top-full pt-2 text-center text-ink-muted ${days.length >= CROWDED && place % 2 === 0 ? 'max-sm:hidden' : ''}`}
              >
                {WEEKDAY.format(day)} <span className="block">{day.getDate()}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
