import type { LucideIcon } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { ICON_TILE, PANEL, SECTION_TITLE } from './styles.ts'

interface SectionCardProps {
  /** The place a link of the page jumps to. */
  id?: string
  title: string
  Icon: LucideIcon
  /** One line under the title. */
  description?: ReactNode
  /** The button or link of the whole section. */
  action?: ReactNode
  children: ReactNode
}

/** One block of a page: what it is about, what can be done with it and its content. */
export function SectionCard({ id, title, Icon, description, action, children }: SectionCardProps) {
  const titleId = useId()

  return (
    <section
      id={id}
      data-card=""
      aria-labelledby={titleId}
      className={`${PANEL} flex min-w-0 scroll-mt-20 lg:scroll-mt-4 flex-col gap-5 p-4 sm:p-6`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className={`${ICON_TILE} size-10 bg-accent/10 text-accent`}>
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-48 flex-1">
          <h2 id={titleId} className={SECTION_TITLE}>
            {title}
          </h2>
          {description ? <p className="text-sm text-ink-muted">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
