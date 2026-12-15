import type { ReactNode } from 'react'
import type { OrderTotals, WorkItem } from '../../shared/api/types.ts'
import { DataTable, TABLE_CELL, TABLE_ROW } from '../../shared/ui/DataTable.tsx'
import { textOrDash } from '../../shared/ui/fieldRules.ts'
import { formatCents, kindLabel, workStatusLabel } from './workItemRules.ts'

const HEADERS = ['N.º', 'Tipo', 'Descripción', 'Cantidad', 'Precio unitario', 'Total', 'Estado', 'Trabajador']

/** The totals of the paper order, in the order and with the names it prints them. */
const TOTALS: readonly { key: keyof OrderTotals; label: string }[] = [
  { key: 'parts_cents', label: 'Ref.' },
  { key: 'labor_cents', label: 'M.O.' },
  { key: 'outsourced_cents', label: 'T.O.T.' },
  { key: 'total_cents', label: 'Total' },
]

function statusText(item: WorkItem): string {
  const status = workStatusLabel(item.status)
  return item.cancel_reason ? `${status}: ${item.cancel_reason}` : status
}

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
 * is given, so the order page and the printed order can share it.
 */
export function WorkItemsTable({ items, totals, renderActions }: WorkItemsTableProps) {
  return (
    <>
      {items.length === 0 ? (
        <p className="text-sm text-ink-muted">Sin trabajos registrados.</p>
      ) : (
        <DataTable headers={renderActions ? [...HEADERS, 'Acciones'] : HEADERS}>
          {items.map((item, index) => (
            <tr key={item.id} className={TABLE_ROW}>
              <td className={TABLE_CELL}>{index + 1}</td>
              <td className={TABLE_CELL}>{kindLabel(item.kind)}</td>
              <td className={TABLE_CELL}>{item.description}</td>
              <td className={TABLE_CELL}>{item.quantity}</td>
              <td className={TABLE_CELL}>{formatCents(item.unit_price_cents)}</td>
              <td className={TABLE_CELL}>{formatCents(item.total_cents)}</td>
              <td className={TABLE_CELL}>{statusText(item)}</td>
              <td className={TABLE_CELL}>{textOrDash(item.worker_name)}</td>
              {renderActions ? <td className={TABLE_CELL}>{renderActions(item, index + 1)}</td> : null}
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
