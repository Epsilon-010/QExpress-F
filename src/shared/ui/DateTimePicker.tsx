import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { FloatingPanel } from './FloatingPanel.tsx'
import {
  addDays,
  addMonths,
  type Clock,
  clockOf,
  localMoment,
  minuteChoices,
  momentAt,
  noonOf,
  weeksOf,
} from './localMoment.ts'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, PICKER } from './styles.ts'
import { useDismiss } from './useDismiss.ts'

const SHOWN = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
const MONTH = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric' })
const DAY_NAME = new Intl.DateTimeFormat('es-MX', { dateStyle: 'full' })
const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']
const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]

/** How many days each key moves on the calendar. */
const DAY_STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
const MONTH_STEPS: Record<string, number> = { PageUp: -1, PageDown: 1 }

interface DateTimePickerProps {
  id: string
  label: string
  /** Written `2026-12-20T10:30`; empty when there is none. */
  value: string
  onChange: (value: string) => void
  /** Whether the date can be taken away. */
  optional: boolean
  invalid: boolean
  describedBy: string | undefined
}

/** A field that opens a calendar and the hours of the day. Every choice is taken at once. */
export function DateTimePicker({
  id,
  label,
  value,
  onChange,
  optional,
  invalid,
  describedBy,
}: DateTimePickerProps) {
  const area = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  useDismiss(area, open, (escaped) => (escaped ? finish() : setOpen(false)))

  /** Closes the calendar from inside, so the focus does not get lost with it. */
  function finish() {
    field.current?.focus()
    setOpen(false)
  }

  return (
    <div ref={area} className="relative">
      <button
        ref={field}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={`${id}-calendar`}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onClick={() => setOpen(!open)}
        className={PICKER}
      >
        <CalendarDays aria-hidden="true" className="size-4.5 shrink-0 text-ink-muted" />
        {value === '' ? (
          <span className="truncate text-ink-muted">Elegir fecha y hora</span>
        ) : (
          <span className="truncate">{SHOWN.format(new Date(value))}</span>
        )}
      </button>
      {open ? (
        <FloatingPanel title={label} onClose={finish} className="w-80">
          <dialog
            open
            id={`${id}-calendar`}
            aria-label={label}
            className="static flex w-full flex-col gap-3 bg-transparent text-ink sm:p-2"
          >
            <CalendarAndClock value={value} onChange={onChange} onFinish={finish} />
            <div className="flex gap-2 border-t border-line pt-3">
              <button type="button" onClick={() => onChange(localMoment(new Date()))} className={QUICK}>
                Ahora
              </button>
              {optional && value !== '' ? (
                <button
                  type="button"
                  onClick={() => {
                    onChange('')
                    finish()
                  }}
                  className={QUICK}
                >
                  Quitar
                </button>
              ) : null}
              <button type="button" onClick={finish} className={`${BUTTON_PRIMARY} ml-auto`}>
                Listo
              </button>
            </div>
          </dialog>
        </FloatingPanel>
      ) : null}
    </div>
  )
}

const QUICK = `${BUTTON_SECONDARY} px-4!`
const MONTH_BUTTON =
  'flex size-11 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-canvas hover:text-ink sm:size-9'

interface CalendarAndClockProps extends Pick<DateTimePickerProps, 'value' | 'onChange'> {
  onFinish: () => void
}

function CalendarAndClock({ value, onChange, onFinish }: CalendarAndClockProps) {
  const [openedAt] = useState(() => localMoment(new Date()))
  const today = openedAt.slice(0, 10)
  const chosenDay = value.slice(0, 10)
  // The day the keyboard is on; its month is the one in sight.
  const [cursor, setCursor] = useState(chosenDay || today)
  const cursorButton = useRef<HTMLButtonElement>(null)
  // Before anything is chosen the clock stands at the last five minutes.
  const now = clockOf(openedAt)
  const clock = value === '' ? { ...now, minute: now.minute - (now.minute % 5) } : clockOf(value)

  // The keyboard enters the calendar when it opens.
  useEffect(() => {
    cursorButton.current?.focus({ preventScroll: true })
  }, [])

  function takeDay(day: string) {
    setCursor(day)
    onChange(momentAt(day, clock))
  }

  const setClock = (change: Partial<Clock>) =>
    onChange(momentAt(chosenDay || cursor, { ...clock, ...change }))

  function moveCursor(event: KeyboardEvent) {
    const days = DAY_STEPS[event.key]
    const months = MONTH_STEPS[event.key]
    if (days === undefined && months === undefined) return
    event.preventDefault()
    // The day may be of a month that is not drawn yet.
    flushSync(() => setCursor(days === undefined ? addMonths(cursor, months ?? 0) : addDays(cursor, days)))
    cursorButton.current?.focus({ preventScroll: true })
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Mes anterior"
          onClick={() => setCursor(addMonths(cursor, -1))}
          className={MONTH_BUTTON}
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        <p aria-live="polite" className="font-semibold first-letter:uppercase">
          {MONTH.format(noonOf(cursor))}
        </p>
        <button
          type="button"
          aria-label="Mes siguiente"
          onClick={() => setCursor(addMonths(cursor, 1))}
          className={MONTH_BUTTON}
        >
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>

      <table
        aria-label="Días"
        data-month={cursor.slice(0, 7)}
        className="w-full table-fixed text-center text-sm"
      >
        <thead aria-hidden="true">
          <tr>
            {WEEKDAYS.map((name) => (
              <th key={name} className="pb-1.5 text-xs font-normal text-ink-muted">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeksOf(cursor).map((week) => (
            <tr key={week.find((day) => day !== null)}>
              {week.map((day, place) => (
                // The blanks of a week have nothing but their place.
                <td key={day ?? `blank-${place}`} className="p-0">
                  {day === null ? null : (
                    <button
                      ref={day === cursor ? cursorButton : undefined}
                      type="button"
                      tabIndex={day === cursor ? 0 : -1}
                      aria-label={DAY_NAME.format(noonOf(day))}
                      aria-pressed={day === chosenDay}
                      aria-current={day === today ? 'date' : undefined}
                      onClick={() => takeDay(day)}
                      onKeyDown={moveCursor}
                      className="size-10 cursor-pointer rounded-full tabular-nums hover:bg-canvas aria-pressed:bg-accent aria-pressed:font-semibold aria-pressed:text-accent-ink aria-[current=date]:not-aria-pressed:font-semibold aria-[current=date]:not-aria-pressed:text-accent sm:size-9"
                    >
                      {Number(day.slice(8))}
                    </button>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex gap-2">
        <ClockColumn
          label="Hora"
          chosen={clock.hour}
          choices={HOURS.map((hour) => ({ value: hour, label: String(hour) }))}
          onChoose={(hour) => setClock({ hour })}
          onFinish={onFinish}
        />
        <ClockColumn
          label="Minutos"
          chosen={clock.minute}
          choices={minuteChoices(clock.minute).map((minute) => ({
            value: minute,
            label: String(minute).padStart(2, '0'),
          }))}
          onChoose={(minute) => setClock({ minute })}
          onFinish={onFinish}
        />
        <ClockColumn
          label="Mañana o tarde"
          chosen={clock.afternoon ? 1 : 0}
          choices={[
            { value: 0, label: 'a.m.' },
            { value: 1, label: 'p.m.' },
          ]}
          onChoose={(half) => setClock({ afternoon: half === 1 })}
          onFinish={onFinish}
        />
      </div>
    </>
  )
}

interface ClockColumnProps {
  label: string
  chosen: number
  choices: readonly { value: number; label: string }[]
  onChoose: (value: number) => void
  onFinish: () => void
}

/** One part of the time, in a short list that rolls under the finger. */
function ClockColumn({ label, chosen, choices, onChoose, onFinish }: ClockColumnProps) {
  const group = useId()
  const column = useRef<HTMLDivElement>(null)

  // The chosen one stays in the middle. Only the column moves, not the page.
  useEffect(() => {
    const box = column.current
    const mark = box?.querySelector(`[value="${chosen}"]`)?.parentElement
    if (box && mark) box.scrollTop = mark.offsetTop - (box.clientHeight - mark.offsetHeight) / 2
  }, [chosen])

  return (
    <div
      ref={column}
      role="radiogroup"
      aria-label={label}
      className="relative h-32 flex-1 overflow-y-auto overscroll-contain rounded-xl bg-canvas p-1"
    >
      {choices.map((choice) => (
        <label
          key={choice.value}
          className="relative flex h-10 cursor-pointer items-center justify-center rounded-lg text-sm tabular-nums hover:bg-raised has-checked:bg-accent has-checked:font-semibold has-checked:text-accent-ink has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ink"
        >
          <input
            type="radio"
            name={group}
            value={choice.value}
            checked={choice.value === chosen}
            onChange={() => onChoose(choice.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              // It would send the whole form.
              event.preventDefault()
              onFinish()
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
          {choice.label}
        </label>
      ))}
    </div>
  )
}
