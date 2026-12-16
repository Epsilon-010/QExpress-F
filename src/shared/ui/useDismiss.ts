import { type RefObject, useEffect, useEffectEvent } from 'react'

/** While `open`, calls `onClose` when the person presses Escape (`escaped`) or goes somewhere outside of `area`. */
export function useDismiss(
  area: RefObject<HTMLElement | null>,
  open: boolean,
  onClose: (escaped: boolean) => void,
) {
  const close = useEffectEvent(onClose)

  useEffect(() => {
    if (!open) return undefined
    const leave = (event: Event) => {
      if (event.target instanceof Node && !area.current?.contains(event.target)) close(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(true)
    }
    document.addEventListener('pointerdown', leave)
    document.addEventListener('focusin', leave)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', leave)
      document.removeEventListener('focusin', leave)
      document.removeEventListener('keydown', escape)
    }
  }, [area, open])
}
