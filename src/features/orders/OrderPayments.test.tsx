import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Order, Payment } from '../../shared/api/types.ts'
import { choiceIn, choicesIn, chosenIn } from '../../test/choices.ts'
import { pickMoment } from '../../test/controls.ts'
import { inOrder, json, problem, stubApi } from '../../test/fakeApi.ts'
import {
  antennaConcept,
  matsConcept,
  order1,
  otherConcept,
  payment1,
  payment2,
  staff1,
} from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'
import { formatMoment } from './orderLabels.ts'

const ORDER_PATH = `/api/v1/orders/${order1.id}`
const ORDER = `GET ${ORDER_PATH}`
const PAY = `POST ${ORDER_PATH}/payments`
const CANCEL_1 = `POST ${ORDER_PATH}/payments/${payment1.id}/cancel`
const CATALOG = 'GET /api/v1/inventory-concepts'

const A_UUID: unknown = expect.stringMatching(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)

const HEADERS = ['N.º', 'Fecha', 'Forma de pago', 'Monto', 'Recibió', 'Estado']

const paid: Order = {
  ...order1,
  payments: [payment1, payment2],
  balance: {
    work_cents: 215050,
    storage_cents: 30000,
    charged_cents: 245050,
    paid_cents: 100000,
    due_cents: 145050,
  },
}

const ROW_1 = ['1', formatMoment(payment1.paid_at), 'Efectivo', '$1,000.00', 'Staff 1', 'Vigente']
const ROW_2 = [
  '2',
  formatMoment(payment2.paid_at),
  'Tarjeta',
  '$500.50',
  'Admin 1',
  'Cancelado: Wrong amount',
]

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

const payments = () => within(screen.getByRole('region', { name: 'Pagos' }))

const balance = () =>
  within(payments().getByRole('list', { name: 'Saldo' }))
    .getAllByRole('listitem')
    .map((line) => line.textContent)

/** The rows of the table of payments, without the column of actions. */
const listedPayments = () =>
  payments()
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .slice(0, HEADERS.length)
        .map((cell) => cell.textContent),
    )

/** The names of the buttons on the row of a payment; row 0 is the header. */
const actionsOf = (row: number) =>
  payments()
    .getAllByRole('row')
    .slice(row, row + 1)
    .flatMap((found) => within(found).queryAllByRole('button'))
    .map((button) => button.getAttribute('aria-label'))

const save = (user: Awaited<ReturnType<typeof openOrder>>['user']) =>
  user.click(payments().getByRole('button', { name: 'Guardar' }))

const formClosed = () =>
  waitFor(() => expect(payments().queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument())

describe('payments of an order', () => {
  it('shows the balance the backend computed and says so when nothing was paid', async () => {
    await openOrder(order1)

    expect(balance()).toEqual([
      'Trabajos $0.00',
      'Resguardo $0.00',
      'Total a cobrar $0.00',
      'Pagado $0.00',
      'Por pagar $0.00',
    ])
    expect(payments().getByText('Sin pagos registrados.')).toBeInTheDocument()
    expect(payments().queryByRole('table')).not.toBeInTheDocument()
    expect(payments().getByRole('button', { name: 'Registrar pago' })).toBeInTheDocument()
  })

  it('lists the payments oldest first, the cancelled ones with their reason and no action', async () => {
    await openOrder(paid)

    expect(
      payments()
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual([...HEADERS, 'Acciones'])
    expect(listedPayments()).toEqual([ROW_1, ROW_2])
    expect(actionsOf(1)).toEqual(['Cancelar pago 1'])
    expect(actionsOf(2)).toEqual([])
    expect(balance()).toEqual([
      'Trabajos $2,150.50',
      'Resguardo $300.00',
      'Total a cobrar $2,450.50',
      'Pagado $1,000.00',
      'Por pagar $1,450.50',
    ])
  })

  it('reads a negative rest as a balance in favor of the customer', async () => {
    await openOrder({ ...paid, balance: { ...paid.balance, paid_cents: 250000, due_cents: -4950 } })

    expect(balance().at(-1)).toBe('Saldo a favor del cliente $49.50')
  })

  it('records a payment in cash now, and shows the stored order', async () => {
    const { callsTo, user } = await openOrder(order1, {
      [ORDER]: inOrder(
        () => json(200, order1),
        () => json(200, { ...paid, payments: [payment1] }),
      ),
      [PAY]: () => json(201, paid),
    })

    await user.click(payments().getByRole('button', { name: 'Registrar pago' }))

    expect(payments().getByRole('heading', { name: 'Nuevo pago' })).toBeInTheDocument()
    expect(payments().queryByRole('button', { name: 'Registrar pago' })).not.toBeInTheDocument()
    expect(choicesIn(payments().getByLabelText('Forma de pago'))).toEqual([
      'Efectivo',
      'Tarjeta',
      'Transferencia',
      'Otro',
    ])
    expect(chosenIn(payments().getByLabelText('Forma de pago'))).toBe('Efectivo')
    await user.type(payments().getByLabelText('Monto'), ' 1000 ')
    await save(user)

    await formClosed()
    expect(callsTo(PAY).map((call) => call.body)).toEqual([
      { method: 'cash', amount_cents: 100000, request_id: A_UUID },
    ])
    expect(callsTo(ORDER)).toHaveLength(2)
    expect(listedPayments()).toEqual([ROW_1])
    expect(balance().at(-1)).toBe('Por pagar $1,450.50')
    expect(payments().getByRole('button', { name: 'Registrar pago' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('starts the form on the payment method of the order', async () => {
    const { user } = await openOrder({ ...order1, payment_method: 'transfer' })

    await user.click(payments().getByRole('button', { name: 'Registrar pago' }))

    expect(chosenIn(payments().getByLabelText('Forma de pago'))).toBe('Transferencia')
  })

  it.each([
    ['0.01', 1],
    ['19.99', 1999],
    ['1.15', 115],
    ['1250.5', 125050],
    ['99999999.99', 9_999_999_999],
  ])('sends the amount "%s" as %i whole cents', async (typed, cents) => {
    const { callsTo, user } = await openOrder(order1, { [PAY]: () => json(201, paid) })

    await user.click(payments().getByRole('button', { name: 'Registrar pago' }))
    await user.type(payments().getByLabelText('Monto'), typed)
    await save(user)

    await formClosed()
    expect(callsTo(PAY).map((call) => call.body)).toEqual([
      { method: 'cash', amount_cents: cents, request_id: A_UUID },
    ])
  })

  it('records a payment with its method and the date that was written', async () => {
    const { callsTo, user } = await openOrder(order1, { [PAY]: () => json(201, paid) })

    await user.click(payments().getByRole('button', { name: 'Registrar pago' }))
    await user.click(choiceIn(payments().getByLabelText('Forma de pago'), 'Tarjeta'))
    await user.type(payments().getByLabelText('Monto'), '500.50')
    await pickMoment(user, payments().getByLabelText('Fecha del pago'), '2026-12-15T12:30')
    await save(user)

    await formClosed()
    expect(callsTo(PAY).map((call) => call.body)).toEqual([
      {
        method: 'card',
        amount_cents: 50050,
        paid_at: new Date('2026-12-15T12:30').toISOString(),
        request_id: A_UUID,
      },
    ])
  })

  it('does not send an amount the backend would refuse, and discards the payment on cancel', async () => {
    const { callsTo, user } = await openOrder(order1)

    await user.click(payments().getByRole('button', { name: 'Registrar pago' }))
    await save(user)
    expect(payments().getByRole('alert')).toHaveTextContent('Escribe el monto')

    await user.type(payments().getByLabelText('Monto'), '1,250.50')
    await save(user)
    expect(payments().getByRole('alert')).toHaveTextContent(
      'El monto va en pesos, mayor a cero, con hasta dos decimales y sin comas; máximo 99999999.99',
    )

    await user.click(payments().getByRole('button', { name: 'Cancelar' }))
    expect(payments().queryByLabelText('Monto')).not.toBeInTheDocument()
    expect(callsTo(PAY)).toHaveLength(0)
    expect(payments().getByRole('button', { name: 'Registrar pago' })).toBeInTheDocument()
  })

  it('takes no new payments on a cancelled order, but still lets one be cancelled', async () => {
    await openOrder({ ...paid, status: 'cancelled' })

    expect(payments().queryByRole('button', { name: 'Registrar pago' })).not.toBeInTheDocument()
    expect(listedPayments()).toEqual([ROW_1, ROW_2])
    expect(actionsOf(1)).toEqual(['Cancelar pago 1'])
  })

  it('still takes payments on a delivered order', async () => {
    await openOrder({ ...paid, status: 'delivered' })

    expect(payments().getByRole('button', { name: 'Registrar pago' })).toBeInTheDocument()
  })

  it('asks for the reason before cancelling a payment and sends it', async () => {
    const cancelled: Payment = {
      ...payment1,
      cancelled_at: '2026-12-15T19:00:00Z',
      cancel_reason: 'Typed twice',
    }
    const after: Order = {
      ...paid,
      payments: [cancelled, payment2],
      balance: { ...paid.balance, paid_cents: 0, due_cents: 245050 },
    }
    const { callsTo, user } = await openOrder(paid, {
      [ORDER]: inOrder(
        () => json(200, paid),
        () => json(200, after),
      ),
      [CANCEL_1]: () => json(200, after),
    })

    await user.click(payments().getByRole('button', { name: 'Cancelar pago 1' }))
    expect(payments().getByRole('heading', { name: 'Cancelar pago 1' })).toBeInTheDocument()
    expect(payments().getByRole('button', { name: 'Cancelar pago 1' })).toBeDisabled()
    await save(user)

    expect(payments().getByRole('alert')).toHaveTextContent('Escribe el motivo de la cancelación')
    expect(callsTo(CANCEL_1)).toHaveLength(0)

    await user.type(payments().getByLabelText('Motivo de la cancelación'), ' Typed twice ')
    await save(user)

    await formClosed()
    expect(callsTo(CANCEL_1).map((call) => call.body)).toEqual([{ reason: 'Typed twice' }])
    expect(callsTo(ORDER)).toHaveLength(2)
    expect(listedPayments()[0]?.[5]).toBe('Cancelado: Typed twice')
    expect(actionsOf(1)).toEqual([])
    expect(balance().at(-1)).toBe('Por pagar $2,450.50')
  })

  it('does not send a reason longer than the backend takes, and keeps the payment when the form is left', async () => {
    const { callsTo, user } = await openOrder(paid)

    await user.click(payments().getByRole('button', { name: 'Cancelar pago 1' }))
    fireEvent.change(payments().getByLabelText('Motivo de la cancelación'), {
      target: { value: 'r'.repeat(301) },
    })
    await save(user)

    expect(payments().getByRole('alert')).toHaveTextContent('No puede tener más de 300 caracteres')
    await user.click(payments().getByRole('button', { name: 'Cancelar' }))

    expect(payments().queryByLabelText('Motivo de la cancelación')).not.toBeInTheDocument()
    expect(callsTo(CANCEL_1)).toHaveLength(0)
    expect(listedPayments()).toEqual([ROW_1, ROW_2])
    expect(payments().getByRole('button', { name: 'Cancelar pago 1' })).toBeEnabled()
  })

  it.each([
    ['A cancelled order takes no payments', 'Una orden cancelada no recibe pagos'],
    ['The payment date cannot be in the future', 'La fecha del pago no puede ser futura'],
    ['This order already has the most payments allowed', 'Esta orden ya tiene el máximo de pagos'],
  ])('shows why a payment was rejected with "%s" and keeps what was typed', async (detail, message) => {
    const { callsTo, user } = await openOrder(paid, { [PAY]: () => problem(409, detail) })

    await user.click(payments().getByRole('button', { name: 'Registrar pago' }))
    await user.type(payments().getByLabelText('Monto'), '10')
    await save(user)

    expect(await payments().findByRole('alert')).toHaveTextContent(message)
    expect(payments().getByLabelText('Monto')).toHaveValue('10')
    expect(callsTo(ORDER)).toHaveLength(1)

    await user.click(payments().getByRole('button', { name: 'Cancelar' }))
    expect(payments().queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each([
    ['Payment not found', 'Pago no encontrado'],
    ['That payment is already cancelled', 'Ese pago ya está cancelado'],
  ])('shows why a cancellation was rejected with "%s" and keeps the reason', async (detail, message) => {
    const { callsTo, user } = await openOrder(paid, { [CANCEL_1]: () => problem(409, detail) })

    await user.click(payments().getByRole('button', { name: 'Cancelar pago 1' }))
    await user.type(payments().getByLabelText('Motivo de la cancelación'), 'Typed twice')
    await save(user)

    expect(await payments().findByRole('alert')).toHaveTextContent(message)
    expect(payments().getByLabelText('Motivo de la cancelación')).toHaveValue('Typed twice')
    await waitFor(() => expect(callsTo(ORDER)).toHaveLength(2))
    expect(listedPayments()).toEqual([ROW_1, ROW_2])
  })

  it('shows the stored payments after a refused cancellation, and offers a new payment again', async () => {
    const cancelled: Payment = {
      ...payment1,
      cancelled_at: '2026-12-15T19:00:00Z',
      cancel_reason: 'Typed twice',
    }
    const { user } = await openOrder(paid, {
      [ORDER]: inOrder(
        () => json(200, paid),
        () => json(200, { ...paid, payments: [cancelled, payment2] }),
      ),
      [CANCEL_1]: () => problem(409, 'That payment is already cancelled'),
    })

    await user.click(payments().getByRole('button', { name: 'Cancelar pago 1' }))
    await user.type(payments().getByLabelText('Motivo de la cancelación'), 'Typed twice')
    await save(user)

    await waitFor(() => expect(listedPayments()[0]?.[5]).toBe('Cancelado: Typed twice'))
    expect(payments().getByRole('alert')).toHaveTextContent('Ese pago ya está cancelado')
    expect(payments().queryByLabelText('Motivo de la cancelación')).not.toBeInTheDocument()
    expect(payments().getByRole('button', { name: 'Registrar pago' })).toBeEnabled()
  })

  describe('sent more than once', () => {
    const idsOf = (calls: readonly { body: unknown }[]) =>
      calls.map(({ body }) =>
        typeof body === 'object' && body !== null && 'request_id' in body ? body.request_id : undefined,
      )

    it('keeps its id on a retry, and takes a new one when the amount, the method or the date changes', async () => {
      const { callsTo, user } = await openOrder(order1, { [PAY]: () => new TypeError('Failed to fetch') })
      const sendAgain = async (times: number) => {
        await save(user)
        await waitFor(() => expect(callsTo(PAY)).toHaveLength(times))
        await payments().findByRole('button', { name: 'Guardar' })
      }

      await user.click(payments().getByRole('button', { name: 'Registrar pago' }))
      await user.type(payments().getByLabelText('Monto'), '10')
      await sendAgain(1)
      await sendAgain(2)
      await user.type(payments().getByLabelText('Monto'), '0')
      await sendAgain(3)
      await user.click(choiceIn(payments().getByLabelText('Forma de pago'), 'Tarjeta'))
      await sendAgain(4)
      await pickMoment(user, payments().getByLabelText('Fecha del pago'), '2026-12-15T12:30')
      await sendAgain(5)
      await sendAgain(6)

      const [first, second, amount, method, date, last] = idsOf(callsTo(PAY))
      expect(second).toBe(first)
      expect(last).toBe(date)
      expect(new Set([first, amount, method, date]).size).toBe(4)
    })

    it('takes a new id for the next payment, even one with the same data', async () => {
      const { callsTo, user } = await openOrder(order1, { [PAY]: () => json(201, paid) })

      const pay = async () => {
        await user.click(payments().getByRole('button', { name: 'Registrar pago' }))
        await user.type(payments().getByLabelText('Monto'), '10')
        await save(user)
        await formClosed()
      }
      await pay()
      await pay()

      expect(callsTo(PAY)).toHaveLength(2)

      const [first, second] = idsOf(callsTo(PAY))
      expect(second).toEqual(A_UUID)
      expect(second).not.toBe(first)
    })

    it('reads the order again when the form is left after a failure, in case the payment was taken', async () => {
      const { callsTo, user } = await openOrder(order1, {
        [ORDER]: inOrder(
          () => json(200, order1),
          () => json(200, { ...paid, payments: [payment1] }),
        ),
        [PAY]: () => new TypeError('Failed to fetch'),
      })

      await user.click(payments().getByRole('button', { name: 'Registrar pago' }))
      await user.type(payments().getByLabelText('Monto'), '1000')
      await save(user)
      await payments().findByRole('alert')
      expect(callsTo(ORDER)).toHaveLength(1)
      await user.click(payments().getByRole('button', { name: 'Cancelar' }))

      await waitFor(() => expect(listedPayments()).toEqual([ROW_1]))
    })
  })

  it.each(['finished', 'notified', 'delivered'] as const)(
    'shows what is owed on a %s order and refuses more than that',
    async (status) => {
      const { callsTo, user } = await openOrder({ ...paid, status }, { [PAY]: () => json(201, paid) })

      await user.click(payments().getByRole('button', { name: 'Registrar pago' }))
      expect(payments().getByLabelText('Monto')).toHaveAccessibleDescription(
        'En pesos, por ejemplo 1250.50. Por pagar: $1,450.50.',
      )
      await user.type(payments().getByLabelText('Monto'), '1450.51')
      await save(user)
      expect(payments().getByRole('alert')).toHaveTextContent('El pago no puede ser mayor a $1,450.50')
      expect(callsTo(PAY)).toHaveLength(0)

      await user.clear(payments().getByLabelText('Monto'))
      await user.type(payments().getByLabelText('Monto'), '1450.50')
      await save(user)
      await formClosed()
      expect(callsTo(PAY)).toHaveLength(1)
    },
  )

  it('takes an advance of any amount while the work goes on', async () => {
    const { callsTo, user } = await openOrder(
      { ...paid, status: 'in_progress' },
      { [PAY]: () => json(201, paid) },
    )

    await user.click(payments().getByRole('button', { name: 'Registrar pago' }))
    await user.type(payments().getByLabelText('Monto'), '9000')
    await save(user)

    await formClosed()
    expect(callsTo(PAY)).toHaveLength(1)
  })

  it('holds the save button while the payment is on its way', async () => {
    const { callsTo, user } = await openOrder(order1, { [PAY]: () => new Promise<Response>(() => {}) })

    await user.click(payments().getByRole('button', { name: 'Registrar pago' }))
    await user.type(payments().getByLabelText('Monto'), '10')
    await save(user)

    const saving = await payments().findByRole('button', { name: 'Guardando…' })
    expect(saving).toBeDisabled()
    await user.click(saving)
    expect(callsTo(PAY)).toHaveLength(1)
  })
})
