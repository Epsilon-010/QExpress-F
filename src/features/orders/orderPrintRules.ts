import type { DamageView, InventoryConcept, InventoryItem, Order } from '../../shared/api/types.ts'
import { firstNotice } from './noticeRules.ts'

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

/** A text as a CSS string: every sign but letters, digits and spaces goes as its code, so no text can end the string. */
function cssText(text: string): string {
  return Array.from(text, (sign) =>
    /[A-Za-z0-9 ]/.test(sign) ? sign : `\\${(sign.codePointAt(0) ?? 0).toString(16)} `,
  ).join('')
}

/**
 * The foot of every printed page: the folio, the customer and the page. A long order takes two
 * pages, and the second one, with the signatures, has to tell whose order it is when it comes loose.
 */
export function pageFooterRule(folio: string, customer: string): string {
  const text = cssText(`Orden ${folio} · ${customer} · Hoja `)
  return `@page order-sheet { @bottom-center { content: "${text}" counter(page) " de " counter(pages); } }`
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

/** The first notice that stands; before it, only the phone to call. */
export function noticeOf(order: Order): { date: string; phone: string } {
  const first = firstNotice(order.notifications)
  return {
    date: printedDate(first?.notified_at ?? null),
    phone: first?.phone ?? order.notify_phone ?? order.customer.phone ?? '',
  }
}
