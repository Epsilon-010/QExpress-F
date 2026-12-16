import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/** What a list says when it has nothing to show. */
export function EmptyState({ Icon, children }: { Icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-field-line/60 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-ink/6 text-ink-muted">
        <Icon aria-hidden="true" className="size-6" />
      </span>
      <p className="text-ink-muted">{children}</p>
    </div>
  )
}
