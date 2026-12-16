import type { OrderListItem, OrderStatus } from '../../shared/api/types.ts'
import { isClosed, takesNotice } from '../orders/orderStatusRules.ts'

/** The work is not over and the moment promised to the customer already passed. */
export function isLate(order: OrderListItem, now: Date): boolean {
  return isBeingWorkedOn(order.status) && order.promised_at !== null && new Date(order.promised_at) < now
}

/** The orders still to finish that have a promised moment, the soonest first. */
export function nextDeliveries(orders: readonly OrderListItem[]): OrderListItem[] {
  const promised = (order: OrderListItem) => new Date(order.promised_at ?? 0).getTime()
  return orders
    .filter((order) => isBeingWorkedOn(order.status) && order.promised_at !== null)
    .toSorted((one, other) => promised(one) - promised(other))
}

/** What is counted on each day: the vehicles that came in or the ones handed back. */
export type Movement = 'received_at' | 'delivered_at'

export interface DayCount {
  day: Date
  count: number
}

/** How many vehicles moved on each of the last `length` days, in the time zone of the browser; today goes last. */
export function movementsByDay(
  orders: readonly OrderListItem[],
  movement: Movement,
  length: number,
  now: Date,
): DayCount[] {
  return Array.from({ length }, (_, place) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (length - 1 - place))
    const count = orders.filter((order) => {
      const moment = order[movement]
      return moment !== null && new Date(moment).toDateString() === day.toDateString()
    }).length
    return { day, count }
  })
}

/** The top of the scale of a chart of whole numbers: even, so that its middle is also a whole number. */
export function scaleTop(days: readonly DayCount[]): number {
  return Math.max(2, Math.ceil(Math.max(...days.map(({ count }) => count)) / 2) * 2)
}

function isBeingWorkedOn(status: OrderStatus): boolean {
  return !isClosed(status) && !takesNotice(status)
}
