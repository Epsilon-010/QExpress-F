import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { json, problem, stubApi } from '../../test/fakeApi.ts'
import { ApiStatusBadge } from './ApiStatusBadge.tsx'

describe('ApiStatusBadge', () => {
  it('asks the health endpoint and reports the connection', async () => {
    const { calls } = stubApi({ 'GET /api/v1/health': () => json(200, { status: 'ok' }) })

    render(<ApiStatusBadge />)

    expect(await screen.findByText('Servidor conectado')).toBeInTheDocument()
    expect(calls).toEqual([{ method: 'GET', path: '/api/v1/health', body: undefined }])
  })

  it('reports when the server answers with an error', async () => {
    stubApi({ 'GET /api/v1/health': () => problem(503, 'down') })

    render(<ApiStatusBadge />)

    expect(await screen.findByText('Servidor sin conexión')).toBeInTheDocument()
  })

  it('treats a success answer with an unexpected body as no connection', async () => {
    stubApi({ 'GET /api/v1/health': () => json(200, { status: 'starting' }) })

    render(<ApiStatusBadge />)

    expect(await screen.findByText('Servidor sin conexión')).toBeInTheDocument()
  })

  it('reports when the server cannot be reached', async () => {
    stubApi({ 'GET /api/v1/health': () => new TypeError('Failed to fetch') })

    render(<ApiStatusBadge />)

    expect(await screen.findByText('Servidor sin conexión')).toBeInTheDocument()
  })

  it('says it is checking before the answer arrives', () => {
    stubApi({ 'GET /api/v1/health': () => new Promise<Response>(() => {}) })

    render(<ApiStatusBadge />)

    expect(screen.getByText('Comprobando servidor…')).toBeInTheDocument()
  })
})
