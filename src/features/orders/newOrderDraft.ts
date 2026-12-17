import type { Customer } from '../../shared/api/types.ts'
import type { CustomerFormValues } from '../customers/customerFormRules.ts'
import type { VehicleFormValues } from '../vehicles/vehicleFormRules.ts'
import type { Answers } from './inventoryRules.ts'
import type { ReceptionFormValues } from './receptionFormRules.ts'

const PREFIX = 'qexpress:new-order-draft:'
/** Raised when the shape changes, so a draft written by an older version is not read wrong. */
const VERSION = 1

/** What has been captured of a reception and not sent yet. */
export interface NewOrderDraft {
  /** The id of the reception: sending it again after a reload does not store it twice. */
  requestId: string
  customer: Customer | null
  vehicleChoice: string | null
  customerValues: CustomerFormValues
  vehicleValues: VehicleFormValues
  receptionValues: ReceptionFormValues
  answers: Answers
  /** When it was last written, as an ISO moment. */
  savedAt: string
}

/** One draft per user of this browser: whoever signs in next does not get somebody else's reception. */
export function newOrderDraftKey(userId: string): string {
  return PREFIX + userId
}

function isDraft(value: unknown): value is NewOrderDraft & { version: number } {
  if (typeof value !== 'object' || value === null) return false
  const field = (key: string): unknown => Reflect.get(value, key)
  return (
    field('version') === VERSION &&
    typeof field('requestId') === 'string' &&
    typeof field('savedAt') === 'string' &&
    !Number.isNaN(Date.parse(String(field('savedAt')))) &&
    ['customerValues', 'vehicleValues', 'receptionValues', 'answers'].every((key) => {
      const part = field(key)
      return typeof part === 'object' && part !== null
    })
  )
}

/** The draft of the user, or null when there is none or it cannot be read. */
export function readNewOrderDraft(userId: string): NewOrderDraft | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(newOrderDraftKey(userId)) ?? 'null')
    return isDraft(stored) ? stored : null
  } catch {
    return null
  }
}

/** Keeps the draft; a browser that refuses to store it (private mode, full) only loses the copy. */
export function writeNewOrderDraft(userId: string, draft: NewOrderDraft): void {
  try {
    localStorage.setItem(newOrderDraftKey(userId), JSON.stringify({ ...draft, version: VERSION }))
  } catch {
    // Nothing else to do: the form still holds everything.
  }
}

/** Never fails: a browser that refuses its storage has no draft to forget. */
function forget(keys: () => readonly string[]): void {
  try {
    for (const key of keys()) localStorage.removeItem(key)
  } catch {
    // Nothing stored, so nothing to remove.
  }
}

export function forgetNewOrderDraft(userId: string): void {
  forget(() => [newOrderDraftKey(userId)])
}

/** At logout: the drafts hold data of customers, and the browser may be shared. */
export function forgetEveryNewOrderDraft(): void {
  forget(() => Object.keys(localStorage).filter((key) => key.startsWith(PREFIX)))
}
