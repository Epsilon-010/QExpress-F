import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { json, pageOf, stubApi } from '../test/fakeApi.ts'
import { admin1, staff1 } from '../test/fixtures.ts'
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

  it('keeps the screens that do not fit in the bar of a phone under a button', async () => {
    stubApi({ ...sessionOf(admin1), 'GET /api/v1/users': () => pageOf([admin1]) })
    const { user } = renderApp('/')
    const more = await screen.findByRole('button', { name: 'Más' })

    expect(more).toHaveAttribute('aria-expanded', 'false')
    await user.click(more)
    expect(more).toHaveAttribute('aria-expanded', 'true')
    await user.click(screen.getByRole('link', { name: 'Usuarios' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Usuarios' })).toBeInTheDocument()
    expect(more).toHaveAttribute('aria-expanded', 'false')
  })

  it('needs no such button for the screens of the staff', async () => {
    stubApi(sessionOf(staff1))

    renderApp('/')

    await screen.findByRole('link', { name: 'Trabajadores' })
    expect(screen.queryByRole('button', { name: 'Más' })).not.toBeInTheDocument()
  })
})
