import type { OrderListItem, OrderStatus } from '../../shared/api/types.ts'
import { isClosed, takesNotice } from '../orders/orderStatusRules.ts'

const DAYS_SHOWN = 7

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

/** How many vehicles came in on each of the last days, in the time zone of the browser; today goes last. */
export function arrivalsByDay(orders: readonly OrderListItem[], now: Date): { day: Date; count: number }[] {
  return Array.from({ length: DAYS_SHOWN }, (_, place) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (DAYS_SHOWN - 1 - place))
    const count = orders.filter(
      (order) => new Date(order.received_at).toDateString() === day.toDateString(),
    ).length
    return { day, count }
  })
}

function isBeingWorkedOn(status: OrderStatus): boolean {
  return !isClosed(status) && !takesNotice(status)
}
