import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { json, problem, stubApi } from '../../test/fakeApi.ts'
import { admin1, customer1, staff1, vehicle1 } from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'

const CUSTOMER = `GET /api/v1/customers/${customer1.id}`
const VEHICLES = 'GET /api/v1/vehicles'

describe('customer detail', () => {
  it.each([admin1, staff1])('shows the data of the customer and its vehicles to $role', async (account) => {
    const { queriesTo } = stubApi({
      ...sessionOf(account),
      [CUSTOMER]: () => json(200, customer1),
      [VEHICLES]: () => json(200, { items: [vehicle1], total: 1 }),
    })

    renderApp(`/customers/${customer1.id}`)

    expect(await screen.findByRole('heading', { level: 1, name: 'Customer 1' })).toBeInTheDocument()
    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual([
      'Teléfono',
      'Dirección',
      'Código postal',
      'RFC',
    ])
    expect(screen.getAllByRole('definition').map((value) => value.textContent)).toEqual([
      '555 444 5566',
      'Street 1',
      '01000',
      'XAXX010101000',
    ])
    expect(await screen.findByRole('row', { name: /Brand 1/ })).toBeInTheDocument()
    expect(queriesTo(VEHICLES)).toEqual([{ customer_id: customer1.id, limit: '100', offset: '0' }])
  })

  it('shows a dash for the data the customer does not have', async () => {
    stubApi({
      ...sessionOf(staff1),
      [CUSTOMER]: () => json(200, { ...customer1, address: null, postal_code: null, rfc: null }),
      [VEHICLES]: () => json(200, { items: [], total: 0 }),
    })

    renderApp(`/customers/${customer1.id}`)

    await screen.findByRole('heading', { level: 1, name: 'Customer 1' })
    expect(screen.getAllByRole('definition').map((value) => value.textContent)).toEqual([
      '555 444 5566',
      '—',
      '—',
      '—',
    ])
  })

  it('explains that the customer does not exist and asks for no vehicles', async () => {
    const { callsTo } = stubApi({
      ...sessionOf(staff1),
      [CUSTOMER]: () => problem(404, 'Customer not found'),
    })

    const { user } = renderApp(`/customers/${customer1.id}`)

    expect(await screen.findByRole('alert')).toHaveTextContent('Cliente no encontrado')
    expect(callsTo(VEHICLES)).toHaveLength(0)
    await user.click(screen.getByRole('link', { name: 'Volver a clientes' }))
    expect(window.location.pathname).toBe('/customers')
  })
})
