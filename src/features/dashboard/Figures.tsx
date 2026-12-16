import type { LucideIcon } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { ICON_TILE, PANEL } from '../../shared/ui/styles.ts'
import type { DayCount } from './dashboardRules.ts'

interface FigureProps {
  label: string
  value: number
  /** What the number is measured against. */
  note: string
  Icon: LucideIcon
  /** The background and the color of the icon. */
  tone: string
  /** The figure to read first: it goes on black. */
  main?: boolean
  /** A small drawing of the same data. */
  children: ReactNode
}

export function Figure({ label, value, note, Icon, tone, main = false, children }: FigureProps) {
  const id = useId()

  return (
    <div
      className={`${main ? 'on-dark rounded-2xl' : PANEL} grid grid-cols-[auto_minmax(0,1fr)] content-between items-center gap-x-3 gap-y-5 p-5`}
    >
      <dt className="col-span-2 flex items-center gap-3">
        <span className={`${ICON_TILE} ${tone} size-11`}>
          <Icon aria-hidden="true" className="size-5.5" />
        </span>
        <span id={id} className="font-medium">
          {label}
        </span>
      </dt>
      <dd aria-labelledby={id} className="self-end text-4xl leading-none font-bold tabular-nums">
        {value}
      </dd>
      <dd className="flex min-w-0 flex-col gap-2 self-end text-right text-xs text-ink-muted">
        {children}
        {note}
      </dd>
    </div>
  )
}

/** The part of a whole as a bar; the note under it says the whole. */
export function Share({ value, whole, color }: { value: number; whole: number; color: string }) {
  return (
    <span
      aria-hidden="true"
      className="ml-auto block h-2 w-full max-w-36 overflow-hidden rounded-full bg-raised"
    >
      <span
        className={`${color} block h-full rounded-full bg-current`}
        style={{ width: `${whole === 0 ? 0 : (value / whole) * 100}%` }}
      />
    </span>
  )
}

/** The vehicles received on each day as small bars, today in white; the chart of the page has the numbers. */
export function DayBars({ days }: { days: readonly DayCount[] }) {
  const most = Math.max(1, ...days.map(({ count }) => count))

  return (
    <span aria-hidden="true" className="ml-auto flex h-9 items-end gap-1">
      {days.map(({ day, count }) => (
        <span
          key={day.getTime()}
          className="w-2.5 rounded-t-sm bg-accent last:bg-ink"
          style={{ height: `${Math.max(8, (count / most) * 100)}%` }}
        />
      ))}
    </span>
  )
}
