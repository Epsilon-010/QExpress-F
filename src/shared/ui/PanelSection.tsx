import { type LucideIcon, SquarePen } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef } from 'react'
import { ICON_TILE, PANEL, SECTION_TITLE } from './styles.ts'

interface PanelSectionProps {
  title: string
  Icon?: LucideIcon
  children: ReactNode
}

/** A titled block that takes the keyboard focus when it opens, so the next Tab lands inside it. */
export function PanelSection({ title, Icon = SquarePen, children }: PanelSectionProps) {
  const titleId = useId()
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  return (
    <section
      aria-labelledby={titleId}
      className={`${PANEL} overflow-hidden in-[[data-card]]:border in-[[data-card]]:border-line`}
    >
      <div className="on-dark flex items-center gap-3 px-5 py-4 sm:px-6">
        <span className={`${ICON_TILE} size-9 bg-accent text-accent-ink`}>
          <Icon aria-hidden="true" className="size-4.5" />
        </span>
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className={SECTION_TITLE}>
          {title}
        </h2>
      </div>
      <div className="flex flex-col gap-4 p-5 sm:p-6">{children}</div>
    </section>
  )
}
