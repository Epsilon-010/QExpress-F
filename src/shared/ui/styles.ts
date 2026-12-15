/** Shared class lists. They use only the tokens of `src/index.css`. */
const BUTTON_BASE =
  'plate inline-flex min-h-10 items-center justify-center px-5 py-2 text-sm font-semibold whitespace-nowrap not-disabled:cursor-pointer disabled:opacity-60'

export const BUTTON_PRIMARY = `${BUTTON_BASE} text-accent-ink before:bg-accent not-disabled:hover:before:bg-accent-strong`
export const BUTTON_SECONDARY = `${BUTTON_BASE} text-ink before:border before:border-field-line not-disabled:hover:before:bg-line`
export const BUTTON_DANGER = `${BUTTON_BASE} text-danger before:border before:border-danger not-disabled:hover:before:bg-line`
export const LINK =
  'font-medium text-ink underline decoration-accent decoration-2 underline-offset-4 hover:decoration-ink'
export const INPUT =
  'min-h-10 rounded-sm border border-field-line bg-field px-3 py-2 text-ink focus-visible:border-ink'
export const FIELD_LABEL = 'text-sm font-medium'
export const ERROR_TEXT = 'text-sm font-medium text-danger'

/** The wide, slanted lettering of the brand; each use sets its own size. */
export const DISPLAY = 'font-stretch-expanded font-extrabold italic uppercase'
export const PAGE_TITLE = `${DISPLAY} text-2xl leading-tight text-balance sm:text-3xl`
export const SECTION_TITLE = 'font-stretch-expanded text-lg font-bold italic'
