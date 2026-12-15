import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { TrackedOrder } from '../../shared/api/types.ts'
import { json, problem, stubApi } from '../../test/fakeApi.ts'
import { trackedOrder1 } from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { formatMoment } from '../orders/orderLabels.ts'

const TRACK = 'GET /api/v1/tracking/token-1'

async function openLink(order: TrackedOrder = trackedOrder1) {
  const api = stubApi({ [TRACK]: () => json(200, order) })
  renderApp('/t/token-1')
  await screen.findByRole('heading', { level: 1, name: 'Nissan Versa' })
  return api
}

const listed = (name: string) =>
  within(screen.getByRole('list', { name }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)

describe('tracking page of the customer', () => {
  it('shows the state of the vehicle without asking for a session', async () => {
    const { calls } = await openLink()

    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([TRACK])
    expect(screen.getByText('Orden G-12')).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Estado del vehículo' })).toHaveTextContent('En reparación')
    expect(screen.getByText('ABC123')).toBeInTheDocument()
    expect(screen.getByText('Rojo')).toBeInTheDocument()
    expect(screen.getByText(formatMoment('2026-12-16T18:00:00Z'))).toBeInTheDocument()
    expect(listed('Trabajos')).toEqual(['Change brake pads · En proceso', 'Paint the door · Cancelado'])
    expect(listed('Seguimiento')).toEqual([
      `Recibido · ${formatMoment('2026-12-14T16:00:00Z')}`,
      `En reparación · ${formatMoment('2026-12-14T17:30:00Z')}`,
    ])
    expect(listed('Daños al ingresar')).toEqual(['1. Golpe · Lado izquierdo', '2. Rayón · Trasera'])
  })

  it('offers nothing to change and no way into the system', async () => {
    await openLink()

    expect(screen.queryAllByRole('button')).toEqual([])
    expect(screen.queryAllByRole('link')).toEqual([])
    expect(screen.queryAllByRole('textbox')).toEqual([])
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')
  })

  it('tells the customer that the vehicle is ready in words meant for them', async () => {
    await openLink({
      ...trackedOrder1,
      status: 'notified',
      timeline: [{ status: 'notified', changed_at: '2026-12-15T17:00:00Z' }],
    })

    expect(screen.getByRole('status', { name: 'Estado del vehículo' })).toHaveTextContent(
      'Listo para recoger',
    )
    expect(listed('Seguimiento')).toEqual([`Listo para recoger · ${formatMoment('2026-12-15T17:00:00Z')}`])
  })

  it('leaves out what the order does not have', async () => {
    await openLink({
      ...trackedOrder1,
      status: 'delivered',
      promised_at: null,
      delivered_at: '2026-12-17T18:00:00Z',
      vehicle: { brand: 'Nissan', model: 'Versa', color: null, plates: null },
      work: [],
      damage: [],
    })

    expect(screen.getByText(formatMoment('2026-12-17T18:00:00Z'))).toBeInTheDocument()
    expect(screen.getByText('Todavía no hay trabajos registrados.')).toBeInTheDocument()
    for (const label of ['Placas', 'Color', 'Entrega prometida', 'Daños al ingresar']) {
      expect(screen.queryByText(label)).not.toBeInTheDocument()
    }
  })

  it.each([
    [404, 'This link is not valid', 'Este enlace no es válido. Pide uno nuevo al taller.'],
    [
      429,
      'Too many attempts; try again later',
      'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.',
    ],
    [500, 'Unexpected error', 'Ocurrió un error. Intenta de nuevo.'],
  ])('explains a %i', async (status, detail, message) => {
    const { calls } = stubApi({ [TRACK]: () => problem(status, detail) })
    renderApp('/t/token-1')

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(calls).toHaveLength(1)
  })
})
