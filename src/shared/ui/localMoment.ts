/** A day and a time on the clock of the workshop, written `2026-12-20T10:30`; empty when there is none. */

const twoDigits = (value: number) => String(value).padStart(2, '0')

export function localMoment(date: Date): string {
  return `${dayOf(date)}T${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`
}

/** The day alone, written `2026-12-20`. */
export function dayOf(date: Date): string {
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`
}

/** The same day, at noon, so a change of clock never moves it to another one. */
export const noonOf = (day: string) => new Date(`${day}T12:00`)

export function addDays(day: string, count: number): string {
  const date = noonOf(day)
  date.setDate(date.getDate() + count)
  return dayOf(date)
}

/** The same day of another month, or the last one when that month is shorter. */
export function addMonths(day: string, count: number): string {
  const date = noonOf(day)
  const wanted = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + count)
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(wanted, last))
  return dayOf(date)
}

/** The weeks of the month of `day`, from Monday to Sunday; null for the days of other months. */
export function weeksOf(day: string): (string | null)[][] {
  const first = `${day.slice(0, 7)}-01`
  const blanks = (noonOf(first).getDay() + 6) % 7
  const length = noonOf(addDays(addMonths(first, 1), -1)).getDate()
  return Array.from({ length: Math.ceil((blanks + length) / 7) }, (_week, week) =>
    Array.from({ length: 7 }, (_place, place) => {
      const offset = week * 7 + place - blanks
      return offset < 0 || offset >= length ? null : addDays(first, offset)
    }),
  )
}

export interface Clock {
  /** From 1 to 12. */
  hour: number
  minute: number
  afternoon: boolean
}

export function clockOf(moment: string): Clock {
  const hours = Number(moment.slice(11, 13))
  return { hour: hours % 12 || 12, minute: Number(moment.slice(14, 16)), afternoon: hours >= 12 }
}

export function momentAt(day: string, { hour, minute, afternoon }: Clock): string {
  return `${day}T${twoDigits((hour % 12) + (afternoon ? 12 : 0))}:${twoDigits(minute)}`
}

/** Every five minutes, and `minute` too when it falls between two of them. */
export function minuteChoices(minute: number): number[] {
  const choices = Array.from({ length: 12 }, (_, place) => place * 5)
  return choices.includes(minute) ? choices : [...choices, minute].toSorted((a, b) => a - b)
}
