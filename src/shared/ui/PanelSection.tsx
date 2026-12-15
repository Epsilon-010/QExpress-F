import { type ReactNode, useEffect, useId, useRef } from 'react'
import { SECTION_TITLE } from './styles.ts'

/** A titled block that takes the keyboard focus when it opens, so the next Tab lands inside it. */
export function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId()
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4 rounded-xl bg-surface shadow-xs p-6">
      <h2 id={titleId} ref={titleRef} tabIndex={-1} className={SECTION_TITLE}>
        {title}
      </h2>
      {children}
    </section>
  )
}
