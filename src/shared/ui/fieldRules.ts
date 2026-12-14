/** Rules shared by the forms. Every function receives the value already trimmed. */

const PHONE_MAX = 20
// The same shape the backend accepts: at least 7 digits, with spaces, "+", "-" and parentheses around them.
const PHONE_SHAPE = /^[ +\-()]*(?:[0-9][ +\-()]*){7,}$/

/** How a stored optional text is shown in a list. */
export function textOrDash(value: string | null): string {
  return value ?? '—'
}

export function maxLengthError(value: string, max: number): string | undefined {
  return value.length > max ? `No puede tener más de ${max} caracteres` : undefined
}

export function requiredError(value: string, max: number, emptyMessage: string): string | undefined {
  return value === '' ? emptyMessage : maxLengthError(value, max)
}

export function phoneError(value: string, required: boolean): string | undefined {
  if (value === '') return required ? 'Escribe el teléfono' : undefined
  if (value.length > PHONE_MAX || !PHONE_SHAPE.test(value)) {
    return `El teléfono debe tener al menos 7 dígitos y no más de ${PHONE_MAX} caracteres`
  }
  return undefined
}

/** An optional value that must match `shape` when it is not blank. */
export function shapeError(value: string, shape: RegExp, message: string): string | undefined {
  return value === '' || shape.test(value) ? undefined : message
}

/** Keeps only the fields that have a message; an empty object means the form can be sent. */
export function onlyErrors<K extends string>(
  found: Record<K, string | undefined>,
): Partial<Record<K, string>> {
  const errors: Partial<Record<K, string>> = {}
  for (const key in found) {
    const message = found[key]
    if (message) errors[key] = message
  }
  return errors
}

/** The fields that are not blank: a blank optional field is not sent when creating. */
export function filledText<K extends string>(typed: Record<K, string>): Partial<Record<K, string>> {
  const filled: Partial<Record<K, string>> = {}
  for (const key in typed) {
    if (typed[key] !== '') filled[key] = typed[key]
  }
  return filled
}

/**
 * The fields whose typed value differs from the stored one. For the backend a missing field is
 * unchanged and an empty string clears an optional one.
 */
export function changedText<K extends string>(
  stored: Record<NoInfer<K>, string | null>,
  typed: Record<K, string>,
): Partial<Record<K, string>> {
  const changes: Partial<Record<K, string>> = {}
  for (const key in typed) {
    if (typed[key] !== (stored[key] ?? '')) changes[key] = typed[key]
  }
  return changes
}

/** The form values of a stored record: a missing optional text is an empty field. */
export function storedText<K extends string>(
  stored: Record<NoInfer<K>, string | null>,
  empty: Record<K, string>,
): Record<K, string> {
  const values = { ...empty }
  for (const key in empty) values[key] = stored[key] ?? ''
  return values
}
