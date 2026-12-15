import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Order } from '../../shared/api/types.ts'
import { inOrder, json, problem, stubApi } from '../../test/fakeApi.ts'
import {
  antennaConcept,
  matsConcept,
  order1,
  otherConcept,
  staff1,
  workItem1,
  workItem2,
} from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'

const ORDER_PATH = `/api/v1/orders/${order1.id}`
const ORDER = `GET ${ORDER_PATH}`
const STATUS = `POST ${ORDER_PATH}/status`
const CATALOG = 'GET /api/v1/inventory-concepts'

const UNFINISHED_HINT = 'Para entregar el vehículo, termina o cancela los trabajos sin terminar.'

const WORKSHOP_MOVES = [
  'Pasar a Recibido',
  'Pasar a En diagnóstico',
  'Pasar a Esperando autorización',
  'Pasar a En reparación',
  'Pasar a Terminado',
]

/** `order1` after a move: the new status and its step on the timeline. */
function moved(status: Order['status'], note: string | null = null): Order {
  return {
    ...order1,
    status,
    status_history: [
      ...order1.status_history,
      {
        id: '88888888-8888-4888-8888-888888888889',
        from_status: order1.status,
        to_status: status,
        changed_at: '2026-12-15T09:00:00Z',
        changed_by: staff1.id,
        changed_by_name: staff1.name,
        note,
      },
    ],
  }
}

async function openOrder(order: Order, routes: Parameters<typeof stubApi>[0] = {}) {
  const api = stubApi({
    ...sessionOf(staff1),
    [ORDER]: () => json(200, order),
    [CATALOG]: () => json(200, { items: [antennaConcept, matsConcept, otherConcept], total: 3 }),
    ...routes,
  })
  const { user } = renderApp(`/orders/${order.id}`)
  await screen.findByRole('heading', { level: 1, name: `Orden G-${order.folio_number}` })
  await screen.findByRole('group', { name: 'Antena' })
  return { ...api, user }
}

const status = () => within(screen.getByRole('region', { name: 'Estado de la orden' }))

const moves = () =>
  status()
    .queryAllByRole('button')
    .map((button) => button.textContent)

const timeline = () =>
  within(screen.getByRole('list', { name: 'Seguimiento' }))
    .getAllByRole('listitem')
    .map((step) => step.textContent)

const save = (user: Awaited<ReturnType<typeof openOrder>>['user']) =>
  user.click(status().getByRole('button', { name: 'Guardar' }))

const formClosed = () =>
  waitFor(() => expect(status().queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument())

describe('status of an order', () => {
  it('shows the current status and the moves a received order takes', async () => {
    await openOrder(order1)

    expect(status().getByText('Estado actual: Recibido')).toBeInTheDocument()
    expect(moves()).toEqual([...WORKSHOP_MOVES.slice(1), 'Cancelar orden'])
  })

  it.each([
    ['in_progress', 'En reparación', [...WORKSHOP_MOVES.filter((_, at) => at !== 3), 'Cancelar orden']],
    ['finished', 'Terminado', [...WORKSHOP_MOVES.slice(0, 4), 'Entregar', 'Cancelar orden']],
    ['notified', 'Cliente avisado', ['Entregar', 'Cancelar orden']],
  ] as const)('offers a "%s" order only the moves it takes', async (current, label, offered) => {
    await openOrder({ ...order1, status: current })

    expect(status().getByText(`Estado actual: ${label}`)).toBeInTheDocument()
    expect(moves()).toEqual(offered)
  })

  it.each([
    ['delivered', 'Entregado'],
    ['cancelled', 'Cancelada'],
  ] as const)('offers no moves on a %s order', async (current, label) => {
    await openOrder({ ...order1, status: current })

    expect(status().getByText(`Estado actual: ${label}`)).toBeInTheDocument()
    expect(moves()).toEqual([])
  })

  it.each([
    ['finished', workItem1],
    ['notified', workItem2],
  ] as const)('explains why a %s order with unfinished work is not delivered', async (current, item) => {
    await openOrder({ ...order1, status: current, work_items: [item] })

    expect(status().getByText(UNFINISHED_HINT)).toBeInTheDocument()
    expect(moves()).not.toContain('Entregar')
    expect(moves()).toContain('Cancelar orden')
  })

  it('delivers once every item is finished or cancelled, and says nothing before the work ends', async () => {
    const closedItems: Order['work_items'] = [
      { ...workItem1, status: 'done' },
      { ...workItem2, status: 'cancelled', cancel_reason: 'Out of stock' },
    ]
    await openOrder({ ...order1, status: 'finished', work_items: closedItems })
    expect(moves()).toContain('Entregar')
    expect(status().queryByText(UNFINISHED_HINT)).not.toBeInTheDocument()
    cleanup()

    await openOrder({ ...order1, work_items: [workItem1] })
    expect(status().queryByText(UNFINISHED_HINT)).not.toBeInTheDocument()
  })

  it('moves the order without a note and shows the order the server stored', async () => {
    const { callsTo, user } = await openOrder(order1, {
      [ORDER]: inOrder(
        () => json(200, order1),
        () => json(200, moved('diagnosing')),
      ),
      [STATUS]: () => json(200, moved('diagnosing')),
    })

    await user.click(status().getByRole('button', { name: 'Pasar a En diagnóstico' }))

    expect(status().getByRole('heading', { name: 'Cambiar estado a En diagnóstico' })).toBeInTheDocument()
    expect(status().queryByRole('button', { name: 'Cancelar orden' })).not.toBeInTheDocument()
    expect(status().getByLabelText('Nota')).toHaveValue('')
    expect(callsTo(STATUS)).toHaveLength(0)
    await save(user)

    await formClosed()
    expect(callsTo(STATUS).map((call) => call.body)).toEqual([{ status: 'diagnosing' }])
    expect(callsTo(ORDER)).toHaveLength(2)
    expect(status().getByText('Estado actual: En diagnóstico')).toBeInTheDocument()
    expect(moves()).toEqual([...WORKSHOP_MOVES.filter((_, at) => at !== 1), 'Cancelar orden'])
    expect(timeline()).toHaveLength(2)
    expect(timeline()[1]).toContain('En diagnóstico')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('delivers a finished order with the note that was written', async () => {
    const finished: Order = { ...order1, status: 'finished' }
    const { callsTo, user } = await openOrder(finished, {
      [ORDER]: inOrder(
        () => json(200, finished),
        () => json(200, moved('delivered', 'Keys handed')),
      ),
      [STATUS]: () => json(200, moved('delivered', 'Keys handed')),
    })

    await user.click(status().getByRole('button', { name: 'Entregar' }))
    expect(status().getByRole('heading', { name: 'Entregar vehículo' })).toBeInTheDocument()
    await user.type(status().getByLabelText('Nota'), ' Keys handed ')
    await save(user)

    await formClosed()
    expect(callsTo(STATUS).map((call) => call.body)).toEqual([{ status: 'delivered', note: 'Keys handed' }])
    expect(status().getByText('Estado actual: Entregado')).toBeInTheDocument()
    expect(moves()).toEqual([])
    expect(timeline()[1]).toContain('Keys handed')
    // A delivered order takes no more changes anywhere on the page.
    expect(screen.queryByRole('button', { name: 'Editar recepción' })).not.toBeInTheDocument()
  })

  it('asks for the reason before cancelling the order and sends it as the note', async () => {
    const { callsTo, user } = await openOrder(order1, {
      [ORDER]: inOrder(
        () => json(200, order1),
        () => json(200, moved('cancelled', 'Customer declined')),
      ),
      [STATUS]: () => json(200, moved('cancelled', 'Customer declined')),
    })

    await user.click(status().getByRole('button', { name: 'Cancelar orden' }))
    expect(status().getByRole('heading', { name: 'Cancelar orden' })).toBeInTheDocument()
    await save(user)

    expect(status().getByRole('alert')).toHaveTextContent('Escribe el motivo de la cancelación')
    expect(callsTo(STATUS)).toHaveLength(0)

    await user.type(status().getByLabelText('Motivo de la cancelación'), ' Customer declined ')
    await save(user)

    await formClosed()
    expect(callsTo(STATUS).map((call) => call.body)).toEqual([
      { status: 'cancelled', note: 'Customer declined' },
    ])
    expect(callsTo(ORDER)).toHaveLength(2)
    expect(status().getByText('Estado actual: Cancelada')).toBeInTheDocument()
    expect(moves()).toEqual([])
  })

  it('does not send a note longer than the backend takes, and leaves the order as it was on cancel', async () => {
    const { callsTo, user } = await openOrder(order1)

    await user.click(status().getByRole('button', { name: 'Pasar a Terminado' }))
    fireEvent.change(status().getByLabelText('Nota'), { target: { value: 'n'.repeat(301) } })
    await save(user)

    expect(status().getByRole('alert')).toHaveTextContent('No puede tener más de 300 caracteres')
    await user.click(status().getByRole('button', { name: 'Cancelar' }))

    expect(status().queryByLabelText('Nota')).not.toBeInTheDocument()
    expect(callsTo(STATUS)).toHaveLength(0)
    expect(status().getByText('Estado actual: Recibido')).toBeInTheDocument()
    expect(moves()).toEqual([...WORKSHOP_MOVES.slice(1), 'Cancelar orden'])
  })

  it.each([
    ['That status change is not allowed', 'Ese cambio de estado no está permitido'],
    ['A reason is needed to cancel', 'Se necesita un motivo para cancelar'],
    ['Order not found', 'Orden no encontrada'],
    [
      'An order with unfinished work cannot be delivered',
      'No se puede entregar una orden con trabajos sin terminar',
    ],
  ])('shows why a move was rejected with "%s" and keeps what was typed', async (detail, message) => {
    const { callsTo, user } = await openOrder(order1, { [STATUS]: () => problem(409, detail) })

    await user.click(status().getByRole('button', { name: 'Cancelar orden' }))
    await user.type(status().getByLabelText('Motivo de la cancelación'), 'Customer declined')
    await save(user)

    expect(await status().findByRole('alert')).toHaveTextContent(message)
    expect(status().getByLabelText('Motivo de la cancelación')).toHaveValue('Customer declined')
    expect(callsTo(ORDER)).toHaveLength(1)
    expect(status().getByText('Estado actual: Recibido')).toBeInTheDocument()

    await user.click(status().getByRole('button', { name: 'Cancelar' }))
    expect(status().queryByRole('alert')).not.toBeInTheDocument()
  })

  it('holds the save button while the move is on its way', async () => {
    const { callsTo, user } = await openOrder(order1, { [STATUS]: () => new Promise<Response>(() => {}) })

    await user.click(status().getByRole('button', { name: 'Pasar a Terminado' }))
    await save(user)

    const saving = await status().findByRole('button', { name: 'Guardando…' })
    expect(saving).toBeDisabled()
    await user.click(saving)
    expect(callsTo(STATUS)).toHaveLength(1)
    expect(callsTo(ORDER)).toHaveLength(1)
  })
})
