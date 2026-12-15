/** Shared class lists. They use only the tokens of `src/index.css`. */
const BUTTON_BASE =
  'inline-flex min-h-10 items-center justify-center rounded-full px-5 py-2 text-sm font-semibold whitespace-nowrap transition-colors not-disabled:cursor-pointer disabled:opacity-60'

export const BUTTON_PRIMARY = `${BUTTON_BASE} bg-accent text-accent-ink not-disabled:hover:bg-accent-strong`
export const BUTTON_SECONDARY = `${BUTTON_BASE} bg-raised text-ink not-disabled:hover:bg-wine`
export const BUTTON_DANGER = `${BUTTON_BASE} text-danger not-disabled:hover:bg-raised`
export const LINK = 'font-medium text-ink underline decoration-accent underline-offset-4 hover:decoration-ink'
export const INPUT =
  'min-h-10 rounded-xl border border-field-line bg-field px-3 py-2 text-ink focus-visible:border-ink'
export const FIELD_LABEL = 'text-sm font-medium'
export const ERROR_TEXT = 'text-sm font-medium text-danger'

/** The lettering of the titles; each use sets its own size. */
export const DISPLAY = 'font-display font-bold tracking-[-0.01em]'
export const PAGE_TITLE = `${DISPLAY} text-3xl leading-tight text-balance sm:text-4xl`
export const SECTION_TITLE = `${DISPLAY} text-xl`
/** A short state, such as the one of an order. */
export const BADGE =
  'inline-block rounded-full bg-wine px-3 py-1 text-sm font-medium whitespace-nowrap text-ink'
