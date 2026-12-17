import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Vehicle } from '../../shared/api/types.ts'
import { inOrder, json, problem, stubApi } from '../../test/fakeApi.ts'
import { admin1, customer1, staff1, vehicle1 } from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'

const LIST = 'GET /api/v1/vehicles'

const pageOf =
  (total: number, ...items: Vehicle[]) =>
  () =>
    json(200, {
      items,
      total,
      next_cursor: total > items.length ? (items.at(-1)?.id ?? null) : null,
    })

describe('vehicles list', () => {
  it('lists the first page with a link to the owner of each vehicle', async () => {
    const noPlates: Vehicle = {
      ...vehicle1,
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      brand: 'Brand 2',
      plates: null,
      vin: null,
    }
    const { queriesTo } = stubApi({ ...sessionOf(staff1), [LIST]: pageOf(2, vehicle1, noPlates) })

    renderApp('/vehicles')

    const row = within(await screen.findByRole('row', { name: /Brand 1/ }))
    expect(screen.getByRole('heading', { level: 1, name: 'Vehículos' })).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Marca',
      'Modelo',
      'Placas',
      'N.º de serie',
      'Cliente',
    ])
    expect(
      row
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
        .slice(0, 4),
    ).toEqual(['Brand 1', 'Model 1', 'ABC1234', '1HGCM82633A004352'])
    expect(row.getByRole('link', { name: 'Ver cliente de Brand 1 Model 1' })).toHaveAttribute(
      'href',
      `/customers/${customer1.id}`,
    )
    expect(within(screen.getByRole('row', { name: /Brand 2/ })).getAllByRole('cell')[2]).toHaveTextContent(
      '—',
    )
    expect(screen.getByText('Mostrando 1–2 de 2')).toBeInTheDocument()
    expect(queriesTo(LIST)).toEqual([{ limit: '25' }])
  })

  it('searches by plates, serial number, brand or model and pages through the matches', async () => {
    const { queriesTo } = stubApi({
      ...sessionOf(staff1),
      [LIST]: inOrder(pageOf(1, vehicle1), pageOf(40, vehicle1), () =>
        json(200, { items: [vehicle1], total: 40, next_cursor: null }),
      ),
    })

    const { user } = renderApp('/vehicles')
    await screen.findByRole('row', { name: /Brand 1/ })
    await user.type(screen.getByLabelText('Buscar por placas, número de serie, marca o modelo'), 'abc')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))
    expect(await screen.findByText('Mostrando 1–1 de 40')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))

    expect(await screen.findByText('Mostrando 26–26 de 40')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled()
    expect(queriesTo(LIST)).toEqual([
      { limit: '25' },
      { q: 'abc', limit: '25' },
      { q: 'abc', limit: '25', cursor: vehicle1.id },
    ])
  })

  it('says so when nothing matches', async () => {
    stubApi({ ...sessionOf(staff1), [LIST]: pageOf(0) })

    renderApp('/vehicles')

    expect(await screen.findByText('No hay vehículos para mostrar.')).toBeInTheDocument()
  })

  it('explains a list that could not be loaded', async () => {
    stubApi({ ...sessionOf(staff1), [LIST]: () => problem(500, 'Internal Server Error') })

    renderApp('/vehicles')

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
  })

  it.each([admin1, staff1])('is reachable from the navigation for $role', async (account) => {
    stubApi({ ...sessionOf(account), [LIST]: pageOf(1, vehicle1) })

    const { user } = renderApp('/')
    await user.click(await screen.findByRole('link', { name: 'Vehículos' }))

    expect(await screen.findByRole('row', { name: /Brand 1/ })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/vehicles')
  })
})
