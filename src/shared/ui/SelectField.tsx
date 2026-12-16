import { Check, ChevronDown } from 'lucide-react'
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { FloatingPanel } from './FloatingPanel.tsx'
import { FIELD_LABEL, PICKER } from './styles.ts'
import { useDismiss } from './useDismiss.ts'

export interface SelectOption {
  value: string
  label: string
}

interface SelectFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: readonly SelectOption[]
}

/** The option a key goes to from `current`; null when the key does not move. */
function destination(key: string, current: number, options: readonly SelectOption[]): number | null {
  const last = options.length - 1
  if (key === 'ArrowDown') return Math.min(current + 1, last)
  if (key === 'ArrowUp') return Math.max(current - 1, 0)
  if (key === 'Home') return 0
  if (key === 'End') return last
  if (key.length !== 1 || key === ' ') return null
  // A letter goes to the next option that starts with it, and around.
  const startsWithKey = ({ label }: SelectOption) => label.toLowerCase().startsWith(key.toLowerCase())
  const next = options.findIndex((option, place) => place > current && startsWithKey(option))
  const found = next === -1 ? options.findIndex(startsWithKey) : next
  return found === -1 ? null : found
}

/** A labelled list of choices. The focus stays on the field, and the arrows move over the open list. */
export function SelectField({ label, value, onChange, options }: SelectFieldProps) {
  const id = useId()
  const area = useRef<HTMLDivElement>(null)
  const chosen = options.findIndex((option) => option.value === value)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const close = () => setOpen(false)
  useDismiss(area, open, close)

  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [id, open, active])

  function show() {
    setActive(Math.max(chosen, 0))
    setOpen(true)
  }

  function choose(option: SelectOption | undefined) {
    close()
    if (option && option.value !== value) onChange(option.value)
  }

  function press(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    // Enter and the space bar click the button, which opens the list: here they only take an option.
    if (open && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      choose(options[active])
      return
    }
    const next = destination(event.key, open ? active : chosen, options)
    if (next === null) return
    event.preventDefault()
    if (open) setActive(next)
    else show()
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5 max-sm:w-full">
      <label htmlFor={id} className={FIELD_LABEL}>
        {label}
      </label>
      <div ref={area} className="relative">
        <button
          id={id}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-activedescendant={open ? `${id}-${active}` : undefined}
          onClick={open ? close : show}
          onKeyDown={press}
          className={`${PICKER} sm:min-w-48`}
        >
          <span className="truncate">{options[chosen]?.label}</span>
          <ChevronDown
            aria-hidden="true"
            className={`ml-auto size-4 shrink-0 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
        {open ? (
          <FloatingPanel title={label} onClose={close} className="w-max max-w-80 min-w-full">
            <div
              id={`${id}-list`}
              role="listbox"
              aria-label={label}
              // The focus stays on the field when an option is pressed.
              onMouseDown={(event) => event.preventDefault()}
              className="flex flex-col gap-0.5 sm:max-h-72 sm:overflow-y-auto"
            >
              {options.map((option, place) => (
                <div
                  key={option.value}
                  id={`${id}-${place}`}
                  role="option"
                  aria-selected={place === chosen}
                  onClick={() => choose(option)}
                  onMouseMove={() => setActive(place)}
                  className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2 sm:min-h-10 sm:text-sm ${place === active ? 'bg-canvas' : ''} ${place === chosen ? 'font-semibold text-accent' : ''}`}
                >
                  <span className="min-w-0 flex-1 break-words">{option.label}</span>
                  <Check
                    aria-hidden="true"
                    className={`size-4.5 shrink-0 ${place === chosen ? '' : 'invisible'}`}
                  />
                </div>
              ))}
            </div>
          </FloatingPanel>
        ) : null}
      </div>
    </div>
  )
}
