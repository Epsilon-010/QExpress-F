import type { DamageView, InventoryConcept, InventoryItem, Order } from '../../shared/api/types.ts'

type Section = InventoryConcept['section']
type Subsection = NonNullable<InventoryConcept['subsection']>

/** The columns of the inventory, as the paper order names them. */
export const PRINTED_SECTIONS: readonly { section: Section; title: string }[] = [
  { section: 'exterior', title: 'EXTERIORES' },
  { section: 'interior', title: 'INTERIORES' },
  { section: 'accessory', title: 'ACCESORIOS' },
]

const HEADINGS: Record<Subsection, string> = {
  documents: 'DOCUMENTOS',
  mats: 'TAPETES',
  mechanical: 'COMPONENTES MECANICOS',
}

/** The views of the car in the order the paper draws them: one per line, the last two side by side. */
export const PRINTED_VIEWS: readonly DamageView[] = ['right', 'left', 'top', 'front', 'rear']

export type InventoryRow =
  | { kind: 'concept'; id: string; name: string; present: boolean | null; note: string | null }
  | { kind: 'fuel' }
  | { kind: 'heading'; label: string }

/**
 * One column of the inventory, row by row as printed: its concepts by position, a heading where a
 * subsection starts and, on the exterior, the fuel level under the first concept.
 */
export function inventoryRows(
  section: Section,
  concepts: readonly InventoryConcept[],
  answers: readonly InventoryItem[],
): readonly InventoryRow[] {
  const column = concepts
    .filter((concept) => concept.section === section)
    .toSorted((one, other) => one.position - other.position)

  return column.flatMap((concept, index) => {
    const answer = answers.find((item) => item.concept_id === concept.id)
    const rows: InventoryRow[] = []
    if (concept.subsection !== null && concept.subsection !== column[index - 1]?.subsection) {
      rows.push({ kind: 'heading', label: HEADINGS[concept.subsection] })
    }
    rows.push({
      kind: 'concept',
      id: concept.id,
      name: concept.name,
      present: answer?.present ?? null,
      note: answer?.note ?? null,
    })
    if (section === 'exterior' && index === 0) rows.push({ kind: 'fuel' })
    return rows
  })
}

const DATE = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' })
const TIME = new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** The date of a moment in the time zone of the browser; blank, to write it by hand, when there is none. */
export function printedDate(moment: string | null): string {
  return moment === null ? '' : DATE.format(new Date(moment))
}

/** The time of a moment in the time zone of the browser; blank when there is none. */
export function printedTime(moment: string | null): string {
  return moment === null ? '' : TIME.format(new Date(moment))
}

/** The first notice given, the one the storage fee counts from; before it, only the phone to call. */
export function noticeOf(order: Order): { date: string; phone: string } {
  const [first] = order.notifications.toSorted(
    (one, other) => Date.parse(one.notified_at) - Date.parse(other.notified_at),
  )
  return {
    date: printedDate(first?.notified_at ?? null),
    phone: first?.phone ?? order.notify_phone ?? order.customer.phone,
  }
}
