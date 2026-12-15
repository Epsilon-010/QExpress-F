import { describe, expect, it } from 'vitest'
import type { OrderListItem } from '../../shared/api/types.ts'
import { order1 } from '../../test/fixtures.ts'
import { arrivalsByDay, isLate, nextDeliveries } from './dashboardRules.ts'

const NOW = new Date(2026, 11, 15, 12, 0)

const at = (day: number, hour = 9) => new Date(2026, 11, day, hour).toISOString()

const orderWith = (changes: Partial<OrderListItem>): OrderListItem => ({
  id: order1.id,
  folio_number: 1,
  status: 'in_progress',
  customer: order1.customer,
  vehicle: order1.vehicle,
  received_at: at(10),
  promised_at: null,
  delivered_at: null,
  ...changes,
})

describe('isLate', () => {
  it('is late when the promised moment passed and the work is not over', () => {
    expect(isLate(orderWith({ promised_at: at(15, 11) }), NOW)).toBe(true)
    expect(isLate(orderWith({ promised_at: at(15, 13) }), NOW)).toBe(false)
    expect(isLate(orderWith({ promised_at: null }), NOW)).toBe(false)
  })

  it.each(['finished', 'notified', 'delivered', 'cancelled'] as const)('is never late once %s', (status) => {
    expect(isLate(orderWith({ status, promised_at: at(1) }), NOW)).toBe(false)
  })
})

describe('nextDeliveries', () => {
  it('lists the unfinished orders with a promised moment, the soonest first', () => {
    const orders = [
      orderWith({ folio_number: 1, promised_at: at(18) }),
      orderWith({ folio_number: 2, promised_at: null }),
      orderWith({ folio_number: 3, promised_at: at(14) }),
      orderWith({ folio_number: 4, promised_at: at(16), status: 'finished' }),
      orderWith({ folio_number: 5, promised_at: at(16) }),
    ]

    expect(nextDeliveries(orders).map((order) => order.folio_number)).toEqual([3, 5, 1])
  })
})

describe('arrivalsByDay', () => {
  it('counts the vehicles received on each of the last seven days, today last', () => {
    const orders = [at(15, 8), at(15, 11), at(13, 23), at(9, 0), at(8, 23)].map((received_at) =>
      orderWith({ received_at }),
    )

    const days = arrivalsByDay(orders, NOW)

    expect(days.map(({ day }) => day.getDate())).toEqual([9, 10, 11, 12, 13, 14, 15])
    expect(days.map(({ count }) => count)).toEqual([1, 0, 0, 0, 1, 0, 2])
  })
})
