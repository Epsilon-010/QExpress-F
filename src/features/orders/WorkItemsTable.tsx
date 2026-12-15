import type { ReactNode } from 'react'
import type { OrderTotals, WorkItem } from '../../shared/api/types.ts'
import {
  ACTIONS_HEADER,
  DataTable,
  TABLE_ACTIONS_CELL,
  TABLE_CELL,
  TABLE_NUMBER_CELL,
  TABLE_ROW,
  TABLE_TEXT_CELL,
} from '../../shared/ui/DataTable.tsx'
import { textOrDash } from '../../shared/ui/fieldRules.ts'
import { Pill, type PillTone } from '../../shared/ui/Pill.tsx'
import { formatCents, kindLabel, workStatusLabel } from './workItemRules.ts'

const HEADERS = ['N.º', 'Tipo', 'Descripción', 'Cantidad', 'Precio unitario', 'Total', 'Estado', 'Trabajador']
const AMOUNTS = ['Cantidad', 'Precio unitario', 'Total']

const TONES: Record<WorkItem['status'], PillTone> = {
  pending: 'neutral',
  in_progress: 'active',
  done: 'ready',
  cancelled: 'muted',
}

/** The totals of the paper order, in the order and with the names it prints them. */
const TOTALS: readonly { key: keyof OrderTotals; label: string }[] = [
  { key: 'parts_cents', label: 'Ref.' },
  { key: 'labor_cents', label: 'M.O.' },
  { key: 'outsourced_cents', label: 'T.O.T.' },
  { key: 'total_cents', label: 'Total' },
]

interface WorkItemsTableProps {
  /** The work items of the order, by position: the number of an item is its place in this list, from 1. */
  items: readonly WorkItem[]
  /** The totals as the backend computed them; nothing is added here. */
  totals: OrderTotals
  /** Adds a last column with what this returns for each item; the screen that edits puts its buttons there. */
  renderActions?: ((item: WorkItem, number: number) => ReactNode) | undefined
}

/**
 * The requested work of an order with its three totals and their sum. Read only: it shows what it
 * is given, and the screen that edits adds its buttons.
 */
export function WorkItemsTable({ items, totals, renderActions }: WorkItemsTableProps) {
  return (
    <>
      {items.length === 0 ? (
        <p className="text-sm text-ink-muted">Sin trabajos registrados.</p>
      ) : (
        <DataTable headers={renderActions ? [...HEADERS, ACTIONS_HEADER] : HEADERS} numeric={AMOUNTS}>
          {items.map((item, index) => (
            <tr key={item.id} className={TABLE_ROW}>
              <td className={TABLE_CELL}>{index + 1}</td>
              <td className={TABLE_CELL}>{kindLabel(item.kind)}</td>
              <td className={TABLE_TEXT_CELL}>{item.description}</td>
              <td className={TABLE_NUMBER_CELL}>{item.quantity}</td>
              <td className={TABLE_NUMBER_CELL}>{formatCents(item.unit_price_cents)}</td>
              <td className={TABLE_NUMBER_CELL}>{formatCents(item.total_cents)}</td>
              <td className={item.cancel_reason ? TABLE_TEXT_CELL : TABLE_CELL}>
                <Pill tone={TONES[item.status]}>{workStatusLabel(item.status)}</Pill>
                {item.cancel_reason ? `: ${item.cancel_reason}` : null}
              </td>
              <td className={TABLE_CELL}>{textOrDash(item.worker_name)}</td>
              {renderActions ? (
                <td className={TABLE_ACTIONS_CELL}>{renderActions(item, index + 1)}</td>
              ) : null}
            </tr>
          ))}
        </DataTable>
      )}
      <ul aria-label="Totales" className="flex flex-wrap justify-end gap-x-6 gap-y-1 text-sm">
        {TOTALS.map(({ key, label }) => (
          <li key={key}>
            <span className="font-medium text-ink-muted">{label}</span> {formatCents(totals[key])}
          </li>
        ))}
      </ul>
    </>
  )
}
