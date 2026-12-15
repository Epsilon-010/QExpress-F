import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { json, stubApi } from '../test/fakeApi.ts'
import { staff1 } from '../test/fixtures.ts'
import { renderApp } from '../test/renderApp.tsx'
import { sessionOf } from '../test/sessions.ts'

const emptyPage = () => json(200, { items: [], total: 0 })

async function currentScreens() {
  const navigation = await screen.findByRole('navigation', { name: 'Principal' })
  return within(navigation)
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent)
}

describe('AppLayout', () => {
  it('marks only the open screen in the navigation', async () => {
    stubApi({ ...sessionOf(staff1), 'GET /api/v1/customers': emptyPage })

    renderApp('/customers')

    expect(await currentScreens()).toEqual(['Clientes'])
  })

  it('marks the home page only when it is the one open', async () => {
    stubApi(sessionOf(staff1))

    renderApp('/')

    expect(await currentScreens()).toEqual(['Inicio'])
  })
})

describe('HomePage', () => {
  it('links to the everyday tasks', async () => {
    stubApi(sessionOf(staff1))

    renderApp('/')

    const tasks = await screen.findByRole('navigation', { name: 'Tareas frecuentes' })
    const links = within(tasks).getAllByRole('link')
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Recibir un vehículo', '/orders/new'],
      ['Ver las órdenes', '/orders'],
      ['Buscar un cliente', '/customers'],
      ['Buscar un vehículo', '/vehicles'],
    ])
  })
})
