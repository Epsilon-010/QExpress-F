import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { inOrder, json, noContent, pageOf, problem, stubApi } from './test/fakeApi.ts'
import { admin1, staff1 } from './test/fixtures.ts'
import { renderApp } from './test/renderApp.tsx'
import { noSession, sessionOf } from './test/sessions.ts'
import { newOrderDraftKey } from './features/orders/newOrderDraft.ts'

const loginHeading = () => screen.findByRole('heading', { name: 'Iniciar sesión' })

describe('session at startup', () => {
  it('says it is loading until the session check answers', () => {
    stubApi({ 'GET /api/v1/auth/me': () => new Promise<Response>(() => {}) })

    renderApp('/')

    expect(screen.getByRole('status')).toHaveTextContent('Cargando…')
  })

  it('checks the session and shows the home page with the name of the user', async () => {
    const { calls } = stubApi(sessionOf(staff1))

    renderApp('/')

    expect(await screen.findByText(/^Hola, Staff 1\./)).toBeInTheDocument()
    expect(calls[0]).toEqual({ method: 'GET', path: '/api/v1/auth/me', body: undefined })
    expect(calls.map((call) => call.path)).not.toContain('/api/v1/auth/refresh')
  })

  it('restores the session through a refresh when the access cookie expired', async () => {
    const { callsTo } = stubApi({
      'GET /api/v1/auth/me': inOrder(
        () => problem(401, 'Not authenticated'),
        () => json(200, admin1),
      ),
      'POST /api/v1/auth/refresh': () => json(200, admin1),
    })

    renderApp('/')

    expect(await screen.findByText(/^Hola, Admin 1\./)).toBeInTheDocument()
    expect(callsTo('POST /api/v1/auth/refresh')).toHaveLength(1)
  })

  it.each([
    [
      'the session check answers 429',
      { 'GET /api/v1/auth/me': () => problem(429, 'Too many attempts; try again later') },
      'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.',
    ],
    [
      'the session check answers 503',
      { 'GET /api/v1/auth/me': () => problem(503, 'The system is busy; try again in a moment') },
      'El sistema está ocupado. Intenta de nuevo en un momento.',
    ],
    [
      'the refresh answers 503',
      {
        'GET /api/v1/auth/me': () => problem(401, 'Not authenticated'),
        'POST /api/v1/auth/refresh': () => problem(503, 'The system is busy; try again in a moment'),
      },
      'El sistema está ocupado. Intenta de nuevo en un momento.',
    ],
  ])('shows an error that can be retried, not the login, when %s', async (_case, failing, message) => {
    const me = failing['GET /api/v1/auth/me']
    const { callsTo } = stubApi({
      ...failing,
      'GET /api/v1/auth/me': inOrder(me, me, () => json(200, staff1)),
      'GET /api/v1/workers': () => pageOf([]),
    })

    const { user } = renderApp('/workers')

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(window.location.pathname).toBe('/workers')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(callsTo('GET /api/v1/auth/me')).toHaveLength(2))
    await user.click(await screen.findByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Trabajadores' })).toBeInTheDocument()
  })

  it('treats an unreachable server as no session', async () => {
    stubApi({ 'GET /api/v1/auth/me': () => new TypeError('Failed to fetch') })

    renderApp('/')

    expect(await loginHeading()).toBeInTheDocument()
  })
})

describe('routing', () => {
  it('sends an anonymous visitor to the login page', async () => {
    stubApi(noSession)

    renderApp('/')

    expect(await loginHeading()).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })

  it.each(['/workers', '/customers', '/customers/5b8f5a3e-7d0c-4c5e-9a55-0d2f3c1b7e10', '/vehicles'])(
    'sends an anonymous visitor who opens %s to the login page without asking for its data',
    async (path) => {
      const { calls } = stubApi(noSession)

      renderApp(path)

      expect(await loginHeading()).toBeInTheDocument()
      expect(calls.filter((call) => /\/(workers|customers|vehicles)/.test(call.path))).toEqual([])
    },
  )

  it('sends an authenticated user who opens the login page to the home page', async () => {
    stubApi(sessionOf(staff1))

    renderApp('/login')

    expect(await screen.findByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
  })

  it('shows a not-found page for an unknown route', async () => {
    stubApi(sessionOf(staff1))

    const { user } = renderApp('/nowhere')

    expect(await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Volver al inicio' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument()
  })
})

describe('app layout', () => {
  it('shows the product, the user and the role of an admin, with the users link', async () => {
    stubApi(sessionOf(admin1))

    renderApp('/')

    const header = within(await screen.findByRole('banner'))
    expect(header.getByText('Autoservicio Express')).toBeInTheDocument()
    expect(header.getByText('Admin 1')).toBeInTheDocument()
    expect(header.getByText('Administrador')).toBeInTheDocument()
    expect(header.getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '/')
    expect(header.getByRole('link', { name: 'Usuarios' })).toHaveAttribute('href', '/users')
    expect(header.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Inicio',
      'Órdenes',
      'Clientes',
      'Vehículos',
      'Trabajadores',
      'Usuarios',
      'Bitácora',
      'Empezar orden',
    ])
  })

  it('shows the role of a staff user and no users link', async () => {
    stubApi(sessionOf(staff1))

    renderApp('/')

    const header = within(await screen.findByRole('banner'))
    expect(header.getByText('Personal')).toBeInTheDocument()
    expect(header.getByRole('link', { name: 'Inicio' })).toBeInTheDocument()
    expect(header.queryByRole('link', { name: 'Usuarios' })).not.toBeInTheDocument()
    expect(header.getByRole('link', { name: 'Clientes' })).toHaveAttribute('href', '/customers')
    expect(header.getByRole('link', { name: 'Vehículos' })).toHaveAttribute('href', '/vehicles')
    expect(header.getByRole('link', { name: 'Trabajadores' })).toHaveAttribute('href', '/workers')
  })

  it('logs out on the server and returns to the login page', async () => {
    const { callsTo } = stubApi({
      ...noSession,
      ...sessionOf(admin1),
      'POST /api/v1/auth/logout': noContent,
    })

    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))

    expect(await loginHeading()).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
    expect(callsTo('POST /api/v1/auth/logout')).toEqual([
      { method: 'POST', path: '/api/v1/auth/logout', body: undefined },
    ])
  })

  it('forgets at logout the new orders that were being captured, and nothing else', async () => {
    stubApi({ ...noSession, ...sessionOf(admin1), 'POST /api/v1/auth/logout': noContent })
    localStorage.setItem(newOrderDraftKey(admin1.id), '{}')
    localStorage.setItem(newOrderDraftKey(staff1.id), '{}')
    localStorage.setItem('another-key', 'kept')

    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))

    await loginHeading()
    expect(Object.keys(localStorage)).toEqual(['another-key'])
  })

  it('does not send the next user back to the page where the previous one logged out', async () => {
    stubApi({
      ...noSession,
      ...sessionOf(admin1),
      'GET /api/v1/users': () => pageOf([admin1]),
      'POST /api/v1/auth/logout': noContent,
      'POST /api/v1/auth/login': () => json(200, staff1),
    })

    const { user } = renderApp('/users')
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))
    await loginHeading()
    await user.type(screen.getByLabelText('Correo'), 'staff1@example.com')
    await user.type(screen.getByLabelText('Contraseña'), 'password-123')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument()
  })

  it.each([
    ['the server cannot be reached', () => new TypeError('Failed to fetch')],
    ['the server fails', () => problem(500, 'Internal Server Error')],
  ])('keeps the session and says the logout failed when %s', async (_case, reply) => {
    stubApi({ ...noSession, ...sessionOf(staff1), 'POST /api/v1/auth/logout': reply })

    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo cerrar la sesión. Intenta de nuevo.',
    )
    expect(screen.getByText(/^Hola, Staff 1\./)).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
  })

  it('stays on the open page when the logout fails', async () => {
    stubApi({
      ...noSession,
      ...sessionOf(staff1),
      'GET /api/v1/workers': () => pageOf([]),
      'POST /api/v1/auth/logout': () => problem(500, 'Internal Server Error'),
    })

    const { user } = renderApp('/workers')
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cerrar la sesión.')
    expect(window.location.pathname).toBe('/workers')
  })

  it('sends one logout request when the button is clicked twice', async () => {
    let answer: (response: Response) => void = () => {}
    const { callsTo } = stubApi({
      ...noSession,
      ...sessionOf(staff1),
      'POST /api/v1/auth/logout': () => new Promise<Response>((resolve) => (answer = resolve)),
    })

    const { user } = renderApp('/')
    const button = await screen.findByRole('button', { name: 'Cerrar sesión' })
    await user.click(button)
    await user.click(button)
    answer(noContent())

    expect(await loginHeading()).toBeInTheDocument()
    expect(callsTo('POST /api/v1/auth/logout')).toHaveLength(1)
  })

  it('clears the logout error when the next attempt works', async () => {
    stubApi({
      ...noSession,
      ...sessionOf(staff1),
      'POST /api/v1/auth/logout': inOrder(() => new TypeError('Failed to fetch'), noContent),
    })

    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))

    expect(await loginHeading()).toBeInTheDocument()
    expect(screen.queryByText('No se pudo cerrar la sesión. Intenta de nuevo.')).not.toBeInTheDocument()
  })

  it('ends the local session when the server answers that there was no session left', async () => {
    stubApi({
      ...noSession,
      ...sessionOf(staff1),
      'POST /api/v1/auth/logout': () => problem(401, 'Not authenticated'),
    })

    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))

    expect(await loginHeading()).toBeInTheDocument()
  })
})

describe('permissions', () => {
  it('shows a no-permission page to a staff user who opens the users screen', async () => {
    const { callsTo } = stubApi(sessionOf(staff1))

    const { user } = renderApp('/users')

    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument()
    expect(screen.getByText('No tienes permiso para ver esta página.')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/users')
    expect(callsTo('GET /api/v1/users')).toHaveLength(0)
    await user.click(screen.getByRole('link', { name: 'Volver al inicio' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument()
  })

  it('lets an admin open the users screen from the navigation', async () => {
    stubApi({ ...sessionOf(admin1), 'GET /api/v1/users': () => pageOf([admin1]) })

    const { user } = renderApp('/')
    await user.click(await screen.findByRole('link', { name: 'Usuarios' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Usuarios' })).toBeInTheDocument()
  })
})

describe('session expiry', () => {
  it('stays on the page with the reason when the refresh is refused for now', async () => {
    stubApi({
      ...sessionOf(admin1),
      'GET /api/v1/users': () => problem(401, 'Not authenticated'),
      'POST /api/v1/auth/refresh': () => problem(429, 'Too many attempts; try again later'),
    })

    renderApp('/users')

    expect(await screen.findByRole('alert')).toHaveTextContent('Demasiados intentos.')
    expect(screen.getByRole('heading', { level: 1, name: 'Usuarios' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/users')
  })

  it('returns to the login page when a request fails and the refresh is rejected', async () => {
    stubApi({
      ...noSession,
      ...sessionOf(admin1),
      'GET /api/v1/users': () => problem(401, 'Not authenticated'),
    })

    renderApp('/users')

    expect(await loginHeading()).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })
})
