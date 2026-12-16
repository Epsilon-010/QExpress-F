import { flushSync } from 'react-dom'

/** Draws the errors of a form and takes the keyboard to the first wrong field, which may be out of sight. */
export function showErrors(form: HTMLFormElement | null, draw: () => void) {
  flushSync(draw)
  form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}
