/**
 * The red ribbon between the photo and the form. It covers the edge of the photo with the page color,
 * so the photo seems cut along the curve: upright on wide screens, lying down on narrow ones.
 */
export function LoginRibbon() {
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 260 900"
        preserveAspectRatio="none"
        className="ribbon-unroll absolute inset-y-0 -right-px hidden h-full w-64 lg:block"
      >
        <linearGradient id="ribbon-upright" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="[stop-color:var(--color-wine)]" />
          <stop offset="0.5" className="[stop-color:var(--color-accent)]" />
          <stop offset="1" className="[stop-color:var(--color-wine)]" />
        </linearGradient>
        <path className="fill-canvas" d="M176 0 C80 190 250 400 150 600 C110 690 70 790 120 900 H260 V0 Z" />
        <path
          fill="url(#ribbon-upright)"
          d="M170 0 C64 190 232 400 122 600 C70 700 10 790 40 900 H136 C96 790 130 700 168 606 C262 400 98 190 186 0 Z"
        />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 900 160"
        preserveAspectRatio="none"
        className="absolute inset-x-0 -bottom-px h-20 w-full lg:hidden"
      >
        <linearGradient id="ribbon-flat">
          <stop offset="0" className="[stop-color:var(--color-wine)]" />
          <stop offset="0.6" className="[stop-color:var(--color-accent)]" />
          <stop offset="1" className="[stop-color:var(--color-wine)]" />
        </linearGradient>
        <path className="fill-canvas" d="M0 120 C200 160 330 20 560 50 C700 68 800 60 900 20 V160 H0 Z" />
        <path
          fill="url(#ribbon-flat)"
          d="M0 96 C200 140 330 4 560 36 C700 54 800 46 900 10 V24 C800 64 700 76 560 62 C340 40 210 190 0 150 Z"
        />
      </svg>
    </>
  )
}
