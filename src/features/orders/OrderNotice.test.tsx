import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Notice, Order } from '../../shared/api/types.ts'
import { choiceIn, choicesIn, chosenIn } from '../../test/choices.ts'
import { pickMoment } from '../../test/controls.ts'
import { inOrder, json, problem, stubApi } from '../../test/fakeApi.ts'
import {
  antennaConcept,
  matsConcept,
  notification1,
  order1,
  otherConcept,
  staff1,
} from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'
import { formatMoment } from './orderLabels.ts'

const ORDER_PATH = `/api/v1/orders/${order1.id}`
const ORDER = `GET ${ORDER_PATH}`
const NOTIFY = `POST ${ORDER_PATH}/notifications`
const CANCEL_1 = `POST ${ORDER_PATH}/notifications/${notification1.id}/cancel`
const CATALOG = 'GET /api/v1/inventory-concepts'

const RULE =
  'Después del aviso el cliente tiene 3 días para recoger el vehículo; después se cobran $150 por día.'
const HINT = 'El aviso se registra cuando el trabajo está terminado.'
const FREE_UNTIL = '2026-12-18T17:00:00Z'

const finished: Order = { ...order1, status: 'finished' }

const notification2: Notice = {
  ...notification1,
  id: 'ddddddd2-dddd-4ddd-8ddd-ddddddddddd2',
  channel: 'message',
  phone: '555 000 1122',
  notified_at: '2026-12-16T10:00:00Z',
}

const notified: Order = {
  ...order1,
  status: 'notified',
  notifications: [notification1],
  storage: { free_until: FREE_UNTIL, days_charged: 0, fee_cents: 0 },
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

const notice = () => within(screen.getByRole('region', { name: 'Aviso al cliente' }))

/** The text of each notice, without its button. */
const listedNotices = () =>
  within(notice().getByRole('list', { name: 'Avisos' }))
    .getAllByRole('listitem')
    .map((item) => item.firstElementChild?.textContent)

const cancelled1: Notice = {
  ...notification1,
  cancelled_at: '2026-12-15T17:30:00Z',
  cancel_reason: 'Wrong customer',
}

const save = (user: Awaited<ReturnType<typeof openOrder>>['user']) =>
  user.click(notice().getByRole('button', { name: 'Guardar' }))

const formClosed = () =>
  waitFor(() => expect(notice().queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument())

describe('customer notice of an order', () => {
  it('says that the notice waits for the work to be finished', async () => {
    await openOrder(order1)

    expect(notice().getByText(RULE)).toBeInTheDocument()
    expect(notice().getByText(HINT)).toBeInTheDocument()
    expect(notice().getByText('Sin avisos registrados.')).toBeInTheDocument()
    expect(notice().queryByRole('button')).not.toBeInTheDocument()
    expect(notice().queryByText(/Resguardo/)).not.toBeInTheDocument()
  })

  it.each(['delivered', 'cancelled'] as const)('takes no new notice on a %s order', async (status) => {
    await openOrder({ ...notified, status })

    expect(notice().queryByRole('button', { name: 'Registrar aviso' })).not.toBeInTheDocument()
    expect(notice().getByRole('button', { name: 'Cancelar aviso 1' })).toBeEnabled()
    expect(notice().queryByText(HINT)).not.toBeInTheDocument()
    expect(listedNotices()).toHaveLength(1)
  })

  it('lists the notices with their date, channel, phone and who gave them', async () => {
    await openOrder({ ...notified, notifications: [notification1, notification2] })

    expect(listedNotices()).toEqual([
      `${formatMoment(notification1.notified_at)} · Llamada · 555 444 5566 · Staff 1`,
      `${formatMoment(notification2.notified_at)} · Mensaje · 555 000 1122 · Staff 1`,
    ])
    expect(notice().queryByText(HINT)).not.toBeInTheDocument()
    expect(notice().getByRole('button', { name: 'Registrar aviso' })).toBeInTheDocument()
  })

  it('shows until when the storage is free, and nothing charged while it is', async () => {
    await openOrder(notified)

    expect(notice().getByText(`Resguardo sin costo hasta ${formatMoment(FREE_UNTIL)}.`)).toBeInTheDocument()
    expect(notice().queryByText(/Resguardo cobrado/)).not.toBeInTheDocument()
  })

  it.each([
    [1, 15000, 'Resguardo cobrado: 1 día · $150.00'],
    [3, 45000, 'Resguardo cobrado: 3 días · $450.00'],
  ])('shows the %i charged days of storage with the fee the backend computed', async (days, fee, text) => {
    await openOrder({ ...notified, storage: { free_until: FREE_UNTIL, days_charged: days, fee_cents: fee } })

    expect(notice().getByText(text)).toBeInTheDocument()
  })

  it('records a call to the phone of the order now, and shows the stored order', async () => {
    const { callsTo, user } = await openOrder(finished, {
      [ORDER]: inOrder(
        () => json(200, finished),
        () => json(200, notified),
      ),
      [NOTIFY]: () => json(201, notified),
    })

    await user.click(notice().getByRole('button', { name: 'Registrar aviso' }))

    expect(notice().getByRole('heading', { name: 'Nuevo aviso' })).toBeInTheDocument()
    expect(notice().queryByRole('button', { name: 'Registrar aviso' })).not.toBeInTheDocument()
    expect(choicesIn(notice().getByLabelText('Medio'))).toEqual(['Llamada', 'Mensaje'])
    expect(chosenIn(notice().getByLabelText('Medio'))).toBe('Llamada')
    expect(notice().getByLabelText('Teléfono')).toHaveValue('')
    expect(notice().getByLabelText('Fecha del aviso')).toHaveTextContent('Elegir fecha y hora')
    await save(user)

    await formClosed()
    expect(callsTo(NOTIFY).map((call) => call.body)).toEqual([{ channel: 'call' }])
    expect(callsTo(ORDER)).toHaveLength(2)
    expect(listedNotices()).toEqual([
      `${formatMoment(notification1.notified_at)} · Llamada · 555 444 5566 · Staff 1`,
    ])
    expect(notice().getByText(`Resguardo sin costo hasta ${formatMoment(FREE_UNTIL)}.`)).toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: 'Estado de la orden' })).getByText(
        'Estado actual: Cliente avisado',
      ),
    ).toBeInTheDocument()
    expect(notice().getByRole('button', { name: 'Registrar aviso' })).toBeInTheDocument()
  })

  it('records a message with the phone and the date that were written', async () => {
    const { callsTo, user } = await openOrder(notified, { [NOTIFY]: () => json(201, notified) })

    await user.click(notice().getByRole('button', { name: 'Registrar aviso' }))
    await user.click(choiceIn(notice().getByLabelText('Medio'), 'Mensaje'))
    await user.type(notice().getByLabelText('Teléfono'), ' 555 000 1122 ')
    await pickMoment(user, notice().getByLabelText('Fecha del aviso'), '2026-12-16T10:00')
    await save(user)

    await formClosed()
    expect(callsTo(NOTIFY).map((call) => call.body)).toEqual([
      {
        channel: 'message',
        phone: '555 000 1122',
        notified_at: new Date('2026-12-16T10:00').toISOString(),
      },
    ])
  })

  it('charges no storage on a cancelled order', async () => {
    const storage = { free_until: FREE_UNTIL, days_charged: 3, fee_cents: 45000 }
    await openOrder({ ...notified, status: 'cancelled', storage })

    expect(notice().queryByText(/Resguardo/)).not.toBeInTheDocument()
  })

  it('asks for the reason before cancelling a notice, sends it and shows the stored order', async () => {
    const after: Order = { ...order1, status: 'finished', notifications: [cancelled1] }
    const { callsTo, user } = await openOrder(notified, {
      [ORDER]: inOrder(
        () => json(200, notified),
        () => json(200, after),
      ),
      [CANCEL_1]: () => json(200, after),
    })

    await user.click(notice().getByRole('button', { name: 'Cancelar aviso 1' }))
    expect(notice().getByRole('heading', { name: 'Cancelar aviso 1' })).toBeInTheDocument()
    expect(notice().getByRole('button', { name: 'Cancelar aviso 1' })).toBeDisabled()
    expect(notice().queryByRole('button', { name: 'Registrar aviso' })).not.toBeInTheDocument()
    await save(user)

    expect(notice().getByRole('alert')).toHaveTextContent('Escribe el motivo de la cancelación')
    expect(callsTo(CANCEL_1)).toHaveLength(0)

    await user.type(notice().getByLabelText('Motivo de la cancelación'), ' Wrong customer ')
    await save(user)

    await formClosed()
    expect(callsTo(CANCEL_1).map((call) => call.body)).toEqual([{ reason: 'Wrong customer' }])
    await waitFor(() =>
      expect(listedNotices()).toEqual([
        `${formatMoment(notification1.notified_at)} · Llamada · 555 444 5566 · Staff 1 · Cancelado: Wrong customer`,
      ]),
    )
    expect(notice().queryByRole('button', { name: 'Cancelar aviso 1' })).not.toBeInTheDocument()
    expect(notice().getByRole('button', { name: 'Registrar aviso' })).toBeInTheDocument()
    expect(notice().queryByText(/Resguardo/)).not.toBeInTheDocument()
    expect(screen.getByText('Estado actual: Terminado')).toBeInTheDocument()
  })

  it.each([
    ['Notice not found', 'Aviso no encontrado'],
    ['That notice is already cancelled', 'Ese aviso ya está cancelado'],
  ])('says why a notice was not cancelled with "%s" and reads the order again', async (detail, message) => {
    const { callsTo, user } = await openOrder(notified, { [CANCEL_1]: () => problem(409, detail) })

    await user.click(notice().getByRole('button', { name: 'Cancelar aviso 1' }))
    await user.type(notice().getByLabelText('Motivo de la cancelación'), 'Wrong customer')
    await save(user)

    expect(await notice().findByRole('alert')).toHaveTextContent(message)
    expect(notice().getByLabelText('Motivo de la cancelación')).toHaveValue('Wrong customer')
    await waitFor(() => expect(callsTo(ORDER)).toHaveLength(2))

    await user.click(notice().getByRole('button', { name: 'Cancelar' }))
    expect(notice().queryByRole('alert')).not.toBeInTheDocument()
    expect(notice().getByRole('button', { name: 'Cancelar aviso 1' })).toBeEnabled()
  })

  it('does not send a phone the backend would refuse, and discards the notice on cancel', async () => {
    const { callsTo, user } = await openOrder(finished)

    await user.click(notice().getByRole('button', { name: 'Registrar aviso' }))
    await user.type(notice().getByLabelText('Teléfono'), '123')
    await save(user)

    expect(notice().getByRole('alert')).toHaveTextContent(
      'El teléfono debe tener al menos 7 dígitos y no más de 20 caracteres',
    )
    await user.click(notice().getByRole('button', { name: 'Cancelar' }))

    expect(notice().queryByLabelText('Teléfono')).not.toBeInTheDocument()
    expect(callsTo(NOTIFY)).toHaveLength(0)
    expect(notice().getByRole('button', { name: 'Registrar aviso' })).toBeInTheDocument()
  })

  it.each([
    [
      'The customer is notified once the work is finished',
      'El aviso al cliente se registra cuando el trabajo está terminado',
    ],
    [
      'The notice date is outside the stay of the vehicle',
      'La fecha del aviso debe estar entre el ingreso del vehículo y este momento',
    ],
    ['This order already has the most notices allowed', 'Esta orden ya tiene el máximo de avisos'],
  ])('shows why a notice was rejected with "%s" and keeps what was typed', async (detail, message) => {
    const { callsTo, user } = await openOrder(finished, { [NOTIFY]: () => problem(409, detail) })

    await user.click(notice().getByRole('button', { name: 'Registrar aviso' }))
    await user.type(notice().getByLabelText('Teléfono'), '555 000 1122')
    await save(user)

    expect(await notice().findByRole('alert')).toHaveTextContent(message)
    expect(notice().getByLabelText('Teléfono')).toHaveValue('555 000 1122')
    expect(callsTo(ORDER)).toHaveLength(1)

    await user.click(notice().getByRole('button', { name: 'Cancelar' }))
    expect(notice().queryByRole('alert')).not.toBeInTheDocument()
  })

  it('holds the save button while the notice is on its way', async () => {
    const { callsTo, user } = await openOrder(finished, { [NOTIFY]: () => new Promise<Response>(() => {}) })

    await user.click(notice().getByRole('button', { name: 'Registrar aviso' }))
    await save(user)

    const saving = await notice().findByRole('button', { name: 'Guardando…' })
    expect(saving).toBeDisabled()
    await user.click(saving)
    expect(callsTo(NOTIFY)).toHaveLength(1)
  })
})
