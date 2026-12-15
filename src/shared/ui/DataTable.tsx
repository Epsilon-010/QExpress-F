import type { ReactNode } from 'react'
import { ERROR_TEXT } from './styles.ts'

export const TABLE_ROW = 'hover:bg-raised/50 border-b border-line last:border-b-0'
export const TABLE_CELL = 'px-4 py-3'

/** A table with one header per column; the rows are its children. */
export function DataTable({ headers, children }: { headers: readonly string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl bg-surface shadow-xs">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-ink-muted">
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col" className={`${TABLE_CELL} font-medium`}>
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
