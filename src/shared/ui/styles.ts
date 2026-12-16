/** Shared class lists. They use only the tokens of `src/index.css`. */
const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors not-disabled:cursor-pointer disabled:opacity-50'
const REGULAR = `${BUTTON_BASE} min-h-11 px-5 py-2 text-sm`
const SMALL = `${BUTTON_BASE} min-h-8 px-3.5 py-1 text-[0.8125rem] max-lg:min-h-10 max-lg:px-4 max-lg:text-sm`

// The soft fills are see-through, so they work over the white panels and over the gray page.
const PRIMARY = 'bg-accent text-accent-ink not-disabled:hover:bg-accent-strong'
const SECONDARY = 'bg-ink/6 text-ink not-disabled:hover:bg-ink/11'
const DANGER = 'bg-danger/8 text-danger not-disabled:hover:bg-danger/15'

export const BUTTON_PRIMARY = `${REGULAR} ${PRIMARY}`
export const BUTTON_SECONDARY = `${REGULAR} ${SECONDARY}`
export const BUTTON_DANGER = `${REGULAR} ${DANGER}`
/** The actions of one row of a table: smaller, so they do not compete with the actions of the page, but not where they are pressed with a finger. */
export const ROW_BUTTON = `${SMALL} ${SECONDARY}`
export const ROW_BUTTON_DANGER = `${SMALL} ${DANGER}`
export const LINK = 'font-medium text-accent underline-offset-4 hover:underline'
export const INPUT =
  'min-h-11 w-full rounded-xl border border-field-line bg-field px-3.5 py-2 text-ink transition-shadow placeholder:text-ink-muted/80 focus:border-accent focus:ring-4 focus:ring-accent/15 focus:outline-none aria-invalid:border-danger aria-invalid:bg-danger/5'
/** A field that is a button: it shows what was chosen and opens the choices. */
export const PICKER = `${INPUT} flex cursor-pointer items-center gap-3 text-left aria-expanded:border-accent aria-expanded:ring-4 aria-expanded:ring-accent/15`
export const FIELD_LABEL = 'text-sm font-medium'
export const ERROR_TEXT = 'text-sm font-medium text-danger'
/** A white block over the gray page; each use sets its own padding. Inside a `SectionCard` it loses its shadow. */
export const PANEL = 'rounded-2xl bg-surface shadow-panel in-[[data-card]]:shadow-none'
/** The search and the filters of a list, in one row. */
export const TOOLBAR = `${PANEL} flex flex-wrap items-end gap-4 p-4 sm:p-5`
/** The square behind an icon; each use sets its size and its colors. */
export const ICON_TILE = 'flex shrink-0 items-center justify-center rounded-xl'

export const PAGE_TITLE = 'text-2xl font-bold tracking-tight text-balance sm:text-3xl'
export const SECTION_TITLE = 'text-lg font-semibold'
