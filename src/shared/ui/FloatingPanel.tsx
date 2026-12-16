import { type ReactNode, useEffect, useRef } from 'react'

interface FloatingPanelProps {
  /** What is being chosen, written on top of the sheet of a phone. */
  title: string
  onClose: () => void
  /** The width of the panel where it hangs from its field. */
  className: string
  children: ReactNode
}

/**
 * What a field opens: a panel under the field or, on a phone, a sheet at the bottom of the screen, near the
 * thumb. It goes inside the `relative` box of its field.
 */
export function FloatingPanel({ title, onClose, className, children }: FloatingPanelProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' })
  }, [])

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-50 touch-none bg-shell/50 sm:hidden"
      />
      <div
        ref={ref}
        className={`${className} absolute top-full left-0 z-50 mt-2 scroll-my-4 rounded-2xl border border-line bg-surface p-1.5 text-ink shadow-floating max-sm:fixed max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-0 max-sm:max-h-[92dvh] max-sm:w-full max-sm:overflow-y-auto max-sm:overscroll-contain max-sm:rounded-b-none max-sm:border-0 max-sm:px-4 max-sm:pt-5 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))]`}
      >
        <p aria-hidden="true" className="px-1 pb-3 font-semibold sm:hidden">
          {title}
        </p>
        {children}
      </div>
    </>
  )
}
