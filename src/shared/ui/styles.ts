/** Shared class lists. They use only the tokens of `src/index.css`. */
const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors not-disabled:cursor-pointer disabled:opacity-50'
const REGULAR = `${BUTTON_BASE} min-h-10 px-5 py-2 text-sm`
const SMALL = `${BUTTON_BASE} min-h-8 px-3.5 py-1 text-[0.8125rem]`

// The soft fills are see-through, so they work over the white panels and over the gray page.
const PRIMARY = 'bg-accent text-accent-ink not-disabled:hover:bg-accent-strong'
const SECONDARY = 'bg-ink/6 text-ink not-disabled:hover:bg-ink/11'
const DANGER = 'bg-danger/8 text-danger not-disabled:hover:bg-danger/15'

export const BUTTON_PRIMARY = `${REGULAR} ${PRIMARY}`
export const BUTTON_SECONDARY = `${REGULAR} ${SECONDARY}`
export const BUTTON_DANGER = `${REGULAR} ${DANGER}`
/** The actions of one row of a table: smaller, so they do not compete with the actions of the page. */
export const ROW_BUTTON = `${SMALL} ${SECONDARY}`
export const ROW_BUTTON_DANGER = `${SMALL} ${DANGER}`
export const LINK = 'font-medium text-accent underline-offset-4 hover:underline'
export const INPUT = 'min-h-10 rounded-xl border border-field-line bg-field px-3.5 py-1.5 text-ink'
export const FIELD_LABEL = 'text-sm font-medium'
export const ERROR_TEXT = 'text-sm font-medium text-danger'
/** A white block over the gray page; each use sets its own padding. */
export const PANEL = 'rounded-2xl bg-surface shadow-panel'

export const PAGE_TITLE = 'text-2xl font-semibold text-balance'
export const SECTION_TITLE = 'text-base font-semibold'
