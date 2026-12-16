import { type ReactNode, useId } from 'react'
import type { DamageMark, DamageView } from '../../shared/api/types.ts'
import { PANEL } from '../../shared/ui/styles.ts'
import { CarOutline } from './CarOutline.tsx'
import { DAMAGE_VIEWS, damageTypeLabel, type ViewPoint } from './damageRules.ts'

const MARKER_BASE =
  'pointer-events-none absolute flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-semibold'
const MARKER_STORED = `${MARKER_BASE} bg-accent text-accent-ink`
const MARKER_PENDING = `${MARKER_BASE} border border-dashed border-ink bg-accent-strong text-accent-ink`

interface DamageMarkerProps {
  /** Where the marker goes on its view. */
  at: ViewPoint
  /** What a screen reader reads in place of the sign drawn on the marker. */
  label: string
  /** A mark that is not stored yet. */
  pending?: boolean
  children: ReactNode
}

/** One marker on a view. Its place is a share of the drawing, so it holds at any drawn size. */
export function DamageMarker({ at, label, pending = false, children }: DamageMarkerProps) {
  return (
    <span
      style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%` }}
      className={pending ? MARKER_PENDING : MARKER_STORED}
    >
      <span aria-hidden="true">{children}</span>
      <span className="sr-only">{label}</span>
    </span>
  )
}

/** What the drawing needs of a mark; the customer receives marks without their note. */
type DrawnMark = Pick<DamageMark, 'id' | 'view' | 'x' | 'y' | 'damage_type'>

interface DamageViewsProps {
  /** The marks of the order, oldest first: the number of a mark is its place in this list, from 1. */
  marks: readonly DrawnMark[]
  /** Drawn over each view, on the same box as its outline; the screen that edits puts its controls here. */
  renderOverlay?: ((view: DamageView) => ReactNode) | undefined
}

/**
 * The five views of the car with the damage marked on each. Read only: it draws what it is given,
 * so the order page and the page of the customer share it.
 */
export function DamageViews({ marks, renderOverlay }: DamageViewsProps) {
  const id = useId()

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {DAMAGE_VIEWS.map(({ value: view, label }) => (
        <figure
          key={view}
          aria-labelledby={`${id}-${view}`}
          className={`${PANEL} flex flex-col gap-2 p-3 in-[[data-card]]:bg-canvas`}
        >
          <figcaption id={`${id}-${view}`} className="text-sm font-medium text-ink-muted">
            {label}
          </figcaption>
          <div className="relative">
            <CarOutline view={view} className="stroke-ink-muted" />
            {renderOverlay?.(view)}
            {marks.map((mark, index) =>
              mark.view === view ? (
                <DamageMarker
                  key={mark.id}
                  at={mark}
                  label={`Marca ${index + 1}: ${damageTypeLabel(mark.damage_type)}`}
                >
                  {index + 1}
                </DamageMarker>
              ) : null,
            )}
          </div>
        </figure>
      ))}
    </div>
  )
}
