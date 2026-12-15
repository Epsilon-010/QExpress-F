/** Shared class lists. They use only the tokens of `src/index.css`. */
const BUTTON_BASE =
  'inline-flex min-h-10 items-center justify-center rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors not-disabled:cursor-pointer disabled:opacity-60'

export const BUTTON_PRIMARY = `${BUTTON_BASE} bg-accent text-accent-ink not-disabled:hover:bg-accent-strong`
export const BUTTON_SECONDARY = `${BUTTON_BASE} border border-line bg-surface text-ink not-disabled:hover:bg-raised`
export const BUTTON_DANGER = `${BUTTON_BASE} text-danger not-disabled:hover:bg-danger/10`
export const LINK = 'font-medium text-accent underline-offset-4 hover:underline'
export const INPUT =
  'min-h-10 rounded-lg border border-field-line bg-field px-3 py-2 text-ink focus-visible:border-ink'
export const FIELD_LABEL = 'text-sm font-medium'
export const ERROR_TEXT = 'text-sm font-medium text-danger'
/** A white block over the gray page; each use sets its own padding. */
export const PANEL = 'rounded-xl bg-surface shadow-xs'

export const PAGE_TITLE = 'text-2xl font-semibold text-balance'
export const SECTION_TITLE = 'text-base font-semibold'
