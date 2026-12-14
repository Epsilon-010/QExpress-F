import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App.tsx'

function respondWith(response: Response | Error) {
  const fetchMock = vi.fn<typeof fetch>(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function requestedPath(fetchMock: ReturnType<typeof respondWith>): string {
  const request = fetchMock.mock.calls[0]?.[0]
  if (!(request instanceof Request)) throw new Error('fetch was not called with a Request')
  return new URL(request.url).pathname
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

describe('App', () => {
  it('shows the product name', () => {
    respondWith(json(200, { status: 'ok' }))

    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'QExpress' })).toBeInTheDocument()
  })

  it('asks the health endpoint and reports the connection', async () => {
    const fetchMock = respondWith(json(200, { status: 'ok' }))

    render(<App />)

    expect(await screen.findByText('Servidor conectado')).toBeInTheDocument()
    expect(requestedPath(fetchMock)).toBe('/api/v1/health')
  })

  it('reports when the server answers with an error', async () => {
    respondWith(json(503, { type: 'about:blank', title: 'Service Unavailable', status: 503, detail: 'down' }))

    render(<App />)

    expect(await screen.findByText('Servidor sin conexión')).toBeInTheDocument()
  })

  it('treats a success answer with an unexpected body as no connection', async () => {
    respondWith(json(200, { status: 'starting' }))

    render(<App />)

    expect(await screen.findByText('Servidor sin conexión')).toBeInTheDocument()
  })

  it('reports when the server cannot be reached', async () => {
    respondWith(new TypeError('Failed to fetch'))

    render(<App />)

    expect(await screen.findByText('Servidor sin conexión')).toBeInTheDocument()
  })

  it('says it is checking before the answer arrives', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() => new Promise(() => {})),
    )

    render(<App />)

    expect(screen.getByText('Comprobando servidor…')).toBeInTheDocument()
  })
})
