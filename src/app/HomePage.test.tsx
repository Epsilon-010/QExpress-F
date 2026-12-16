import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { OrderListItem, OrderStatus } from '../shared/api/types.ts'
import { json, problem, stubApi } from '../test/fakeApi.ts'
import { order1, staff1 } from '../test/fixtures.ts'
import { renderApp } from '../test/renderApp.tsx'
import { sessionOf } from '../test/sessions.ts'

const LIST = 'GET /api/v1/orders'
const DAY = 24 * 60 * 60 * 1000

const orderIn = (status: OrderStatus, folio: number, promisedInDays: number | null): OrderListItem => ({
  id: `99999999-9999-4999-8999-0000000000${folio}`,
  folio_number: folio,
  status,
  customer: order1.customer,
  vehicle: order1.vehicle,
  received_at: new Date().toISOString(),
  promised_at: promisedInDays === null ? null : new Date(Date.now() + promisedInDays * DAY).toISOString(),
  delivered_at: null,
})

const ORDERS = [
  orderIn('received', 21, 3),
  orderIn('in_progress', 22, -1),
  orderIn('in_progress', 23, null),
  orderIn('finished', 24, -1),
  orderIn('delivered', 25, -1),
]

/** The list of orders, filtered by status as the backend does. */
const ordersApi = (url: string) => {
  const status = new URL(url).searchParams.get('status')
  const items = ORDERS.filter((order) => status === null || order.status === status)
  return json(200, { items, total: items.length })
}

const figure = async (name: string) => (await screen.findByRole('definition', { name })).textContent

describe('HomePage', () => {
  it('sums up the vehicles that are in the workshop', async () => {
    stubApi({ ...sessionOf(staff1), [LIST]: ({ url }) => ordersApi(url) })

    renderApp('/')

    expect(await figure('En el taller')).toBe('4')
    expect(await figure('Esperando autorización')).toBe('0')
    expect(await figure('Listos para entregar')).toBe('1')
    expect(await figure('Entregas atrasadas')).toBe('1')
  })

  it('shows each stage with its orders, and the next deliveries with the late ones marked', async () => {
    stubApi({ ...sessionOf(staff1), [LIST]: ({ url }) => ordersApi(url) })

    renderApp('/')

    const stage = within(await screen.findByRole('region', { name: 'En reparación' }))
    expect(stage.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      `/orders/${ORDERS[1]?.id}`,
      `/orders/${ORDERS[2]?.id}`,
    ])
    const deliveries = within(screen.getByRole('region', { name: 'Próximas entregas' }))
    const rows = deliveries.getAllByRole('listitem').map((row) => row.textContent)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatch(/G-22.*Atrasada/)
    expect(rows[1]).toMatch(/G-21/)
    expect(rows[1]).not.toMatch(/Atrasada/)
  })

  it('counts the vehicles received and delivered on each day of the period', async () => {
    const delivered = { ...orderIn('delivered', 26, null), delivered_at: new Date().toISOString() }
    stubApi({
      ...sessionOf(staff1),
      [LIST]: ({ url }) =>
        new URL(url).searchParams.has('status')
          ? json(200, { items: [], total: 0 })
          : json(200, { items: [...ORDERS, delivered], total: 6 }),
    })
    const { user } = renderApp('/')

    const days = within(await screen.findByRole('list', { name: 'Recibidos por día' })).getAllByRole(
      'listitem',
    )
    expect(days).toHaveLength(7)
    expect(screen.getByText('Recibidos en los últimos 7 días: 6')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Entregados' }))
    await user.click(screen.getByRole('button', { name: '14 días' }))

    const list = within(screen.getByRole('list', { name: 'Entregados por día' }))
    expect(list.getAllByRole('listitem')).toHaveLength(14)
    expect(screen.getByText('Entregados en los últimos 14 días: 1')).toBeInTheDocument()
  })

  it('says why the board could not be read and still lets a vehicle be received', async () => {
    stubApi({ ...sessionOf(staff1), [LIST]: () => problem(503, 'Try later') })

    renderApp('/')

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Recibir un vehículo' })).toHaveAttribute('href', '/orders/new')
  })

  it('searches the orders from any screen', async () => {
    const { queriesTo } = stubApi({ ...sessionOf(staff1), [LIST]: ({ url }) => ordersApi(url) })
    const { user } = renderApp('/')

    await user.type(await screen.findByRole('searchbox'), ' ABC1234 {Enter}')

    expect(await screen.findByRole('heading', { level: 1, name: 'Órdenes' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Buscar órdenes' })).toHaveValue('ABC1234')
    expect(queriesTo(LIST).at(-1)).toEqual({ q: 'ABC1234', limit: '25', offset: '0' })
  })

  it('stays on the screen when the search is blank', async () => {
    stubApi(sessionOf(staff1))
    const { user } = renderApp('/')

    await user.type(await screen.findByRole('searchbox'), '  {Enter}')

    expect(screen.getByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument()
  })
})
