import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { json, pageOf, problem, stubApi } from '../../test/fakeApi.ts'
import { admin1 } from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { noSession } from '../../test/sessions.ts'

async function submitLogin(user: UserEvent, email: string, password: string) {
  await screen.findByRole('heading', { name: 'Iniciar sesión' })
  if (email) await user.type(screen.getByLabelText('Correo'), email)
  if (password) await user.type(screen.getByLabelText('Contraseña'), password)
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('LoginPage', () => {
  it('shows the product name, labelled fields and the server status', async () => {
    stubApi(noSession)

    renderApp('/login')

    expect(await screen.findByRole('heading', { level: 1, name: 'Autoservicio Express' })).toBeInTheDocument()
    expect(screen.getByLabelText('Correo')).toHaveAttribute('type', 'email')
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password')
    expect(await screen.findByText('Servidor conectado')).toBeInTheDocument()
  })

  it('sends the credentials and opens the home page', async () => {
    const { callsTo } = stubApi({ ...noSession, 'POST /api/v1/auth/login': () => json(200, admin1) })

    const { user } = renderApp('/login')
    await submitLogin(user, 'admin1@example.com', 'password-123')

    expect(await screen.findByText(/^Hola, Admin 1\./)).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
    expect(callsTo('POST /api/v1/auth/login')).toEqual([
      {
        method: 'POST',
        path: '/api/v1/auth/login',
        body: { email: 'admin1@example.com', password: 'password-123' },
      },
    ])
  })

  it('returns the visitor to the page they were opening before the login', async () => {
    stubApi({
      ...noSession,
      'POST /api/v1/auth/login': () => json(200, admin1),
      'GET /api/v1/users': () => pageOf([admin1]),
    })

    const { user } = renderApp('/users')
    await submitLogin(user, 'admin1@example.com', 'password-123')

    expect(await screen.findByRole('heading', { level: 1, name: 'Usuarios' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/users')
  })

  it('reports wrong credentials', async () => {
    stubApi({ ...noSession, 'POST /api/v1/auth/login': () => problem(401, 'Invalid email or password') })

    const { user } = renderApp('/login')
    await submitLogin(user, 'admin1@example.com', 'wrong-password')

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos')
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled()
  })

  it('reports too many attempts', async () => {
    stubApi({
      ...noSession,
      'POST /api/v1/auth/login': () => problem(429, 'Too many attempts; try again later'),
    })

    const { user } = renderApp('/login')
    await submitLogin(user, 'admin1@example.com', 'password-123')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Demasiados intentos. Intenta de nuevo más tarde.',
    )
  })

  it('reports a network failure', async () => {
    stubApi({ ...noSession, 'POST /api/v1/auth/login': () => new TypeError('Failed to fetch') })

    const { user } = renderApp('/login')
    await submitLogin(user, 'admin1@example.com', 'password-123')

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor')
  })

  it('reports a server failure', async () => {
    stubApi({ ...noSession, 'POST /api/v1/auth/login': () => problem(500, 'Internal Server Error') })

    const { user } = renderApp('/login')
    await submitLogin(user, 'admin1@example.com', 'password-123')

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor')
  })

  it('asks for both fields without calling the server', async () => {
    const { callsTo } = stubApi(noSession)

    const { user } = renderApp('/login')
    await submitLogin(user, 'admin1@example.com', '')

    expect(await screen.findByRole('alert')).toHaveTextContent('Escribe tu correo y tu contraseña')
    expect(callsTo('POST /api/v1/auth/login')).toHaveLength(0)
  })

  it('disables the button while the login is being sent and clears the previous error', async () => {
    let answer: (response: Response) => void = () => {}
    const pending = new Promise<Response>((resolve) => {
      answer = resolve
    })
    let attempts = 0
    stubApi({
      ...noSession,
      'POST /api/v1/auth/login': () => {
        attempts += 1
        return attempts === 1 ? problem(401, 'Invalid email or password') : pending
      },
    })

    const { user } = renderApp('/login')
    await submitLogin(user, 'admin1@example.com', 'wrong-password')
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('button', { name: 'Entrando…' })).toBeDisabled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    answer(json(200, admin1))
    expect(await screen.findByText(/^Hola, Admin 1\./)).toBeInTheDocument()
  })

  it('shows and hides the password that is being typed', async () => {
    stubApi({})
    const { user } = renderApp('/login')
    const password = await screen.findByLabelText('Contraseña')

    await user.click(screen.getByRole('button', { name: 'Mostrar lo escrito' }))
    expect(password).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('button', { name: 'Ocultar lo escrito' }))
    expect(password).toHaveAttribute('type', 'password')
  })
})
