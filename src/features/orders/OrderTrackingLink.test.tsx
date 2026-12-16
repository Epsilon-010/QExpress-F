import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Order, TrackingLink } from '../../shared/api/types.ts'
import { inOrder, json, problem, stubApi } from '../../test/fakeApi.ts'
import { order1, staff1, trackingLink1 } from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'
import { formatMoment } from './orderLabels.ts'

const ORDER_PATH = `/api/v1/orders/${order1.id}`
const ORDER = `GET ${ORDER_PATH}`
const GENERATE = `POST ${ORDER_PATH}/tracking-link`
const NONE = 'Esta orden todavía no tiene enlace.'
const WARNING = 'El enlace anterior dejará de funcionar. Tendrás que enviar el nuevo al cliente.'

const linked: Order = { ...order1, tracking_link: trackingLink1 }
const link2: TrackingLink = {
  url: 'https://example.com/t/token-2',
  message: 'Message 2 https://example.com/t/token-2',
  created_at: '2026-12-15T17:00:00Z',
}

async function openOrder(order: Order, routes: Parameters<typeof stubApi>[0] = {}) {
  const api = stubApi({
    ...sessionOf(staff1),
    [ORDER]: () => json(200, order),
    'GET /api/v1/inventory-concepts': () => json(200, { items: [], total: 0 }),
    ...routes,
  })
  const { user } = renderApp(`/orders/${order.id}`)
  await screen.findByRole('region', { name: 'Enlace del cliente' })
  return { ...api, user }
}

const section = () => within(screen.getByRole('region', { name: 'Enlace del cliente' }))
const button = (name: string) => section().getByRole('button', { name })

describe('customer link of an order', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('generates the first link with one click and shows the message to send', async () => {
    const { user, callsTo } = await openOrder(order1, {
      [ORDER]: inOrder(
        () => json(200, order1),
        () => json(200, linked),
      ),
      [GENERATE]: () => json(201, linked),
    })
    expect(section().getByText(NONE)).toBeInTheDocument()

    await user.click(button('Generar enlace'))

    expect(await section().findByRole('textbox', { name: 'Mensaje para el cliente' })).toHaveValue(
      trackingLink1.message,
    )
    expect(section().getByRole('link', { name: trackingLink1.url })).toHaveAttribute(
      'href',
      trackingLink1.url,
    )
    expect(section().getByText(`Generado: ${formatMoment(trackingLink1.created_at)}`)).toBeInTheDocument()
    expect(section().queryByText(NONE)).not.toBeInTheDocument()
    expect(callsTo(GENERATE)).toHaveLength(1)
  })

  it('copies the message and the link', async () => {
    const { user } = await openOrder(linked)

    await user.click(button('Copiar mensaje'))
    expect(await section().findByRole('status')).toHaveTextContent('Mensaje copiado.')
    expect(await navigator.clipboard.readText()).toBe(trackingLink1.message)

    await user.click(button('Copiar enlace'))
    await waitFor(() => expect(section().getByRole('status')).toHaveTextContent('Enlace copiado.'))
    expect(await navigator.clipboard.readText()).toBe(trackingLink1.url)
  })

  it.each([
    {
      name: 'the phone to notify',
      order: { ...linked, notify_phone: '555 000 1122' },
      to: '/525550001122',
      hint: 'Se abre WhatsApp con el mensaje escrito para 555 000 1122. Solo falta enviarlo.',
    },
    {
      name: 'the phone of the customer',
      order: { ...linked, notify_phone: null },
      to: '/525554445566',
      hint: 'Se abre WhatsApp con el mensaje escrito para 555 444 5566. Solo falta enviarlo.',
    },
    {
      name: 'a contact chosen there when there is no phone',
      order: { ...linked, notify_phone: null, customer: { ...linked.customer, phone: null } },
      to: '/',
      hint: 'Se abre WhatsApp con el mensaje escrito. Elige ahí al cliente, porque la orden no tiene su número completo.',
    },
  ])('opens WhatsApp with the message for $name', async ({ order, to, hint }) => {
    await openOrder(order)

    const link = section().getByRole<HTMLAnchorElement>('link', { name: 'Enviar por WhatsApp' })
    const url = new URL(link.href)
    expect(url.origin + url.pathname).toBe(`https://wa.me${to}`)
    expect(url.searchParams.get('text')).toBe(trackingLink1.message)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAccessibleDescription(hint)
  })

  it('says it when the browser does not let it copy', async () => {
    const { user } = await openOrder(linked)
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))

    await user.click(button('Copiar mensaje'))

    await waitFor(() =>
      expect(section().getByRole('status')).toHaveTextContent(
        'No se pudo copiar. Selecciona el texto y cópialo a mano.',
      ),
    )
  })

  it('asks before replacing a link that may already be shared', async () => {
    const { user, callsTo } = await openOrder(linked, {
      [ORDER]: inOrder(
        () => json(200, linked),
        () => json(200, { ...linked, tracking_link: link2 }),
      ),
      [GENERATE]: () => json(201, { ...linked, tracking_link: link2 }),
    })

    await user.click(button('Generar enlace nuevo'))
    expect(section().getByText(WARNING)).toBeInTheDocument()
    await user.click(button('Cancelar'))
    expect(section().queryByText(WARNING)).not.toBeInTheDocument()
    expect(callsTo(GENERATE)).toHaveLength(0)

    await user.click(button('Generar enlace nuevo'))
    await user.click(button('Reemplazar enlace'))

    await waitFor(() =>
      expect(section().getByRole('textbox', { name: 'Mensaje para el cliente' })).toHaveValue(link2.message),
    )
    expect(section().queryByText(WARNING)).not.toBeInTheDocument()
    expect(callsTo(GENERATE)).toHaveLength(1)
  })

  it('reports a refused request and keeps the button', async () => {
    const { user } = await openOrder(order1, { [GENERATE]: () => problem(404, 'Order not found') })

    await user.click(button('Generar enlace'))

    expect(await section().findByRole('alert')).toHaveTextContent('Orden no encontrada')
    expect(button('Generar enlace')).toBeEnabled()
  })

  it('keeps the stored link and the question when replacing it fails', async () => {
    const { user } = await openOrder(linked, { [GENERATE]: () => problem(500, 'Unexpected error') })

    await user.click(button('Generar enlace nuevo'))
    await user.click(button('Reemplazar enlace'))

    expect(await section().findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
    expect(section().getByText(WARNING)).toBeInTheDocument()
    expect(section().getByRole('textbox', { name: 'Mensaje para el cliente' })).toHaveValue(
      trackingLink1.message,
    )
  })

  it('does not send a second request while the first is on its way', async () => {
    const { user, callsTo } = await openOrder(order1, { [GENERATE]: () => new Promise<Response>(() => {}) })

    await user.click(button('Generar enlace'))

    expect(button('Generar enlace')).toBeDisabled()
    await user.click(button('Generar enlace'))
    expect(callsTo(GENERATE)).toHaveLength(1)
  })

  it('offers the link on a closed order too', async () => {
    await openOrder({ ...linked, status: 'delivered' })

    expect(button('Generar enlace nuevo')).toBeEnabled()
  })
})
