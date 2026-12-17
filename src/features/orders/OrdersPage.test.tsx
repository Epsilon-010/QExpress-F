import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { OrderListItem } from '../../shared/api/types.ts'
import { pickOption } from '../../test/controls.ts'
import { json, problem, stubApi } from '../../test/fakeApi.ts'
import { admin1, order1, staff1 } from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'
import { formatMoment } from './orderLabels.ts'

const LIST = 'GET /api/v1/orders'

const listed1: OrderListItem = {
  id: order1.id,
  folio_number: order1.folio_number,
  status: order1.status,
  customer: order1.customer,
  vehicle: order1.vehicle,
  received_at: order1.received_at,
  promised_at: order1.promised_at,
  delivered_at: null,
}

const listed2: OrderListItem = {
  ...listed1,
  id: '99999999-9999-4999-8999-999999999990',
  folio_number: 13,
  status: 'in_progress',
  vehicle: { ...order1.vehicle, plates: null },
  promised_at: null,
}

const pageOf =
  (total: number, ...items: OrderListItem[]) =>
  () =>
    json(200, {
      items,
      total,
      next_cursor: total > items.length ? (items.at(-1)?.id ?? null) : null,
    })

const cellsOf = (name: RegExp) =>
  within(screen.getByRole('row', { name }))
    .getAllByRole('cell')
    .map((cell) => cell.textContent)

describe('orders list', () => {
  it.each([admin1, staff1])(
    'lists the orders with their folio, status and dates to $role',
    async (account) => {
      const { queriesTo } = stubApi({ ...sessionOf(account), [LIST]: pageOf(2, listed1, listed2) })

      const { user } = renderApp('/')
      await user.click(await screen.findByRole('link', { name: 'Órdenes' }))

      expect(await screen.findByRole('heading', { level: 1, name: 'Órdenes' })).toBeInTheDocument()
      await screen.findByRole('table')
      expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
        'Folio',
        'Cliente',
        'Vehículo',
        'Placas',
        'Estado',
        'Ingreso',
        'Entrega prometida',
      ])
      expect(cellsOf(/G-12/)).toEqual([
        'G-12',
        'Customer 1',
        'Brand 1 Model 1',
        'ABC1234',
        'Recibido',
        formatMoment(order1.received_at),
        formatMoment(order1.promised_at),
      ])
      expect(cellsOf(/G-13/).slice(3)).toEqual(['—', 'En reparación', formatMoment(order1.received_at), '—'])
      expect(screen.getByRole('link', { name: 'G-12' })).toHaveAttribute('href', `/orders/${order1.id}`)
      expect(screen.getByRole('link', { name: 'Nueva orden' })).toHaveAttribute('href', '/orders/new')
      expect(screen.getByText('Mostrando 1–2 de 2')).toBeInTheDocument()
      // The home page, where the visit starts, reads its own orders in longer pages.
      expect(queriesTo(LIST).filter((query) => query['limit'] === '25')).toEqual([{ limit: '25' }])
    },
  )

  it('searches and filters by status from the first page', async () => {
    const { queriesTo } = stubApi({ ...sessionOf(staff1), [LIST]: pageOf(60, listed1) })
    const { user } = renderApp('/orders')
    await screen.findByRole('table')

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await user.type(screen.getByLabelText('Buscar órdenes'), '  ABC1234 ')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))
    await pickOption(user, screen.getByLabelText('Estado'), 'Terminado')
    await pickOption(user, screen.getByLabelText('Estado'), 'Todos')

    expect(queriesTo(LIST)).toEqual([
      { limit: '25' },
      { limit: '25', cursor: listed1.id },
      { q: 'ABC1234', limit: '25' },
      { q: 'ABC1234', status: 'finished', limit: '25' },
      { q: 'ABC1234', limit: '25' },
    ])
  })

  it('says when there are no orders to show', async () => {
    stubApi({ ...sessionOf(staff1), [LIST]: pageOf(0) })

    renderApp('/orders')

    expect(await screen.findByText('No hay órdenes para mostrar.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows the reason when the list cannot be read', async () => {
    stubApi({ ...sessionOf(staff1), [LIST]: () => problem(403, 'You do not have permission to do this') })

    renderApp('/orders')

    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permiso para hacer esto')
  })
})
