import { type ReactNode, useId } from 'react'
import type { DamageMark, DamageView } from '../../shared/api/types.ts'
import { DAMAGE_VIEWS, damageTypeLabel, type ViewPoint } from './damageRules.ts'

const MARKER_BASE =
  'pointer-events-none absolute flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-semibold'
const MARKER_STORED = `${MARKER_BASE} bg-danger text-accent-ink`
const MARKER_PENDING = `${MARKER_BASE} border border-dashed border-danger bg-surface text-danger`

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

/** Schematic outlines, drawn 200 by 120. Placeholders until the visual style of the app is defined. */
const SIDE_OUTLINE = (
  <>
    <path d="M14 86 V66 Q18 56 50 52 L72 30 Q76 26 86 26 H130 Q140 26 146 33 L164 52 Q186 56 188 70 V86 Z" />
    <path d="M60 52 L78 34 H100 V52 Z M108 34 H130 L148 52 H108 Z" />
    <circle cx="52" cy="86" r="14" />
    <circle cx="150" cy="86" r="14" />
  </>
)

const OUTLINES: Record<DamageView, ReactNode> = {
  left: SIDE_OUTLINE,
  // The same side seen from the other flank: the front of the car points the other way.
  right: <g transform="translate(200 0) scale(-1 1)">{SIDE_OUTLINE}</g>,
  top: (
    <>
      <rect x="16" y="28" width="168" height="64" rx="22" />
      <rect x="74" y="38" width="62" height="44" rx="6" />
      <path d="M56 36 L74 42 M56 84 L74 78 M150 36 L136 42 M150 84 L136 78" />
    </>
  ),
  front: (
    <>
      <path d="M58 50 L70 22 H130 L142 50" />
      <rect x="40" y="50" width="120" height="42" rx="10" />
      <circle cx="58" cy="66" r="7" />
      <circle cx="142" cy="66" r="7" />
      <rect x="82" y="60" width="36" height="12" />
      <rect x="46" y="92" width="18" height="12" />
      <rect x="136" y="92" width="18" height="12" />
    </>
  ),
  rear: (
    <>
      <path d="M58 50 L70 22 H130 L142 50" />
      <rect x="40" y="50" width="120" height="42" rx="10" />
      <rect x="48" y="60" width="22" height="9" />
      <rect x="130" y="60" width="22" height="9" />
      <rect x="84" y="74" width="32" height="10" />
      <rect x="46" y="92" width="18" height="12" />
      <rect x="136" y="92" width="18" height="12" />
    </>
  ),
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
 * so the order page, the printed order and the page of the customer can share it.
 */
export function DamageViews({ marks, renderOverlay }: DamageViewsProps) {
  const id = useId()

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {DAMAGE_VIEWS.map(({ value: view, label }) => (
        <figure
          key={view}
          aria-labelledby={`${id}-${view}`}
          className="flex flex-col gap-2 rounded border border-line bg-surface p-3"
        >
          <figcaption id={`${id}-${view}`} className="text-sm font-medium text-ink-muted">
            {label}
          </figcaption>
          <div className="relative">
            <svg
              viewBox="0 0 200 120"
              aria-hidden="true"
              className="block w-full fill-none stroke-ink-muted"
              strokeWidth="2"
              strokeLinejoin="round"
            >
              {OUTLINES[view]}
            </svg>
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
