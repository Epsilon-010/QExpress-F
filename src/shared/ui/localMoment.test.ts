import { describe, expect, it } from 'vitest'
import { addDays, addMonths, clockOf, localMoment, minuteChoices, momentAt, weeksOf } from './localMoment.ts'

describe('local moments', () => {
  it('writes a date to the minute', () => {
    expect(localMoment(new Date(2026, 0, 5, 8, 3, 40))).toBe('2026-01-05T08:03')
  })

  it('moves days and months across the end of the year', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15')
  })

  it('stays on the last day when the other month is shorter', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29')
  })

  it('lays the month out from Monday to Sunday', () => {
    const weeks = weeksOf('2026-12-16')

    expect(weeks).toHaveLength(5)
    expect(weeks[0]?.slice(0, 2)).toEqual([null, '2026-12-01'])
    expect(weeks[4]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null])
  })

  it.each([
    ['2026-12-16T00:05', { hour: 12, minute: 5, afternoon: false }],
    ['2026-12-16T11:59', { hour: 11, minute: 59, afternoon: false }],
    ['2026-12-16T12:00', { hour: 12, minute: 0, afternoon: true }],
    ['2026-12-16T23:30', { hour: 11, minute: 30, afternoon: true }],
  ])('reads %s on a 12-hour clock and writes it back', (moment, clock) => {
    expect(clockOf(moment)).toEqual(clock)
    expect(momentAt('2026-12-16', clock)).toBe(moment)
  })

  it('offers a minute between two fives in its place', () => {
    expect(minuteChoices(10)).toHaveLength(12)
    expect(minuteChoices(7).slice(0, 4)).toEqual([0, 5, 7, 10])
  })
})
