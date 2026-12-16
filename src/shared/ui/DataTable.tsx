import type { CSSProperties, ReactNode } from 'react'
import { ERROR_TEXT, PANEL } from './styles.ts'

export const ACTIONS_HEADER = 'Acciones'

export const TABLE_ROW = 'group'
const CELL =
  'border-b border-line px-3 py-3.5 first:pl-4 last:pr-4 group-last:border-b-0 group-hover:bg-canvas/60'
export const TABLE_CELL = `${CELL} lg:whitespace-nowrap first:font-medium`
/** A cell with free text, which may take several lines. */
export const TABLE_TEXT_CELL = `${CELL} min-w-32 break-words`
export const TABLE_NUMBER_CELL = `${TABLE_CELL} tabular-nums lg:text-right`
export const TABLE_ACTIONS_CELL = `${CELL} table-actions lg:text-right`
/** The buttons of a row, inside its actions cell. */
export const ROW_ACTIONS = 'flex flex-wrap gap-1.5 max-sm:*:flex-1 lg:justify-end'

interface DataTableProps {
  headers: readonly string[]
  /** The headers of the columns that hold amounts; their cells are `TABLE_NUMBER_CELL`. */
  numeric?: readonly string[]
  children: ReactNode
}

/**
 * A table with one header per column; the rows are its children. On a phone or a tablet each row becomes a card, where
 * `data-table` (see `src/index.css`) writes the header of the column before each value.
 */
export function DataTable({ headers, numeric, children }: DataTableProps) {
  const labels = Object.fromEntries(
    headers.map((header, index) => [`--label-${index + 1}`, JSON.stringify(header)]),
  ) as CSSProperties
  const toTheRight = (header: string) => header === ACTIONS_HEADER || numeric?.includes(header)

  return (
    <div className={`${PANEL} overflow-x-auto p-2 in-[[data-card]]:p-0`}>
      <table style={labels} className="data-table w-full border-separate border-spacing-0 text-left text-sm">
        <thead>
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                scope="col"
                className={`bg-canvas px-3 py-2.5 first:pl-4 last:pr-4 text-xs font-medium whitespace-nowrap text-ink-muted first:rounded-l-xl last:rounded-r-xl ${toTheRight(header) ? 'text-right' : ''}`}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

/** The message of something that failed, announced to screen readers; nothing when there is none. */
export function ErrorAlert({ message }: { message: string | null | undefined }) {
  return message ? (
    <p role="alert" className={ERROR_TEXT}>
      {message}
    </p>
  ) : null
}
