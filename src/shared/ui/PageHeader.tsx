import type { ReactNode } from 'react'
import { PAGE_TITLE } from './styles.ts'

interface PageHeaderProps {
  title: string
  /** What the page is for, in one line. */
  description?: ReactNode
  /** The main button or link of the page. */
  action?: ReactNode
}

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className={PAGE_TITLE}>{title}</h1>
        {description ? <p className="text-ink-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  )
}
