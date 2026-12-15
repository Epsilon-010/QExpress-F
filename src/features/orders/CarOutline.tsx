import type { ReactNode } from 'react'
import type { DamageView } from '../../shared/api/types.ts'

/*
 * The car of the paper order: a sedan, drawn 200 by 120. A stored mark is a share of this box, so a
 * redrawn outline has to keep each part of the car where it is.
 */
const SIDE: ReactNode = (
  <>
    <path d="M33 84 H15 L12 80 L11 72 Q12 64 24 61 L58 55 Q63 54 67 51 L84 38 Q90 33 102 32 H122 Q134 32 142 38 L160 51 L182 54 Q189 56 189 64 L190 76 Q190 82 184 84 H171 A15 15 0 0 0 141 84 H63 A15 15 0 0 0 33 84 Z" />
    <path d="M71 53 L87 41 Q91 37 102 36 H106 V53 Z M110 36 H121 Q131 36 137 41 L151 53 H110 Z" />
    <path d="M71 53 Q66 64 70 82 M108 53 V82 M151 53 Q142 62 139 72" />
    <path d="M94 59 H102 M136 59 H144 M12 74 H31 M173 74 H190 M66 79 H138" />
    <path d="M14 66 L27 62 L25 68 L13 69 Z M184 56 L189 61 V68 H184 Z M74 53 Q68 51 71 47 L78 48 V53 Z" />
    <circle cx="48" cy="84" r="12" />
    <circle cx="48" cy="84" r="7" />
    <circle cx="156" cy="84" r="12" />
    <circle cx="156" cy="84" r="7" />
  </>
)

/** What the front and the rear of the car share: roof, window, body, mirrors, bumper and wheels. */
const END: ReactNode = (
  <>
    <path d="M66 48 L76 28 Q79 24 100 24 Q121 24 124 28 L134 48" />
    <path d="M72 47 L81 31 Q100 28 119 31 L128 47 Z" />
    <path d="M66 48 Q54 50 50 58 L48 76 Q48 90 54 92 H146 Q152 90 152 76 L150 58 Q146 50 134 48 Z" />
    <path d="M66 46 L56 42 L55 48 L64 49 Z M134 46 L144 42 L145 48 L136 49 Z M48 79 H152" />
    <path d="M54 92 V102 H68 V92 M132 92 V102 H146 V92" />
  </>
)

const OUTLINES: Record<DamageView, ReactNode> = {
  left: SIDE,
  // The same side seen from the other flank: the front of the car points the other way.
  right: <g transform="translate(200 0) scale(-1 1)">{SIDE}</g>,
  top: (
    <>
      <path d="M14 60 Q14 36 28 31 Q48 26 100 26 Q160 26 178 31 Q187 38 187 60 Q187 82 178 89 Q160 94 100 94 Q48 94 28 89 Q14 84 14 60 Z" />
      <path d="M66 35 Q57 60 66 85 L82 78 Q77 60 82 42 Z M160 37 Q166 60 160 83 L146 77 Q150 60 146 43 Z" />
      <path d="M71 33 L86 40 H143 L155 34 Q112 30 71 33 Z M71 87 L86 80 H143 L155 86 Q112 90 71 87 Z" />
      <path d="M113 32 V40 M113 80 V88 M24 46 Q42 41 61 40 M24 74 Q42 79 61 80" />
      <path d="M70 28 L66 20 L75 22 L77 27 Z M70 92 L66 100 L75 98 L77 93 Z" />
      <path d="M17 46 L28 34 M17 74 L28 86 M184 44 L176 34 M184 76 L176 86" />
    </>
  ),
  front: (
    <>
      {END}
      <path d="M52 61 L73 65 L71 74 L51 72 Z M148 61 L127 65 L129 74 L149 72 Z" />
      <path d="M80 65 H120 L117 74 H83 Z M81 69 H119 M72 50 Q76 56 78 62 M128 50 Q124 56 122 62" />
      <rect x="86" y="82" width="28" height="7" />
    </>
  ),
  rear: (
    <>
      {END}
      <path d="M50 60 L70 62 V71 L49 71 Z M150 60 L130 62 V71 L151 71 Z" />
      <path d="M72 50 V76 H128 V50 M62 85 H76 M124 85 H138" />
      <rect x="86" y="63" width="28" height="8" />
    </>
  ),
}

/** The outline of one view of the car; the marks are drawn over it. */
export function CarOutline({ view, className }: { view: DamageView; className: string }) {
  return (
    <svg
      viewBox="0 0 200 120"
      aria-hidden="true"
      className={`block w-full fill-none ${className}`}
      strokeWidth="1.5"
      strokeLinejoin="round"
    >
      {OUTLINES[view]}
    </svg>
  )
}
