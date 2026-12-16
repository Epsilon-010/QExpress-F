import { fc, test } from '@fast-check/vitest'
import { describe, expect, it } from 'vitest'
import {
  balanceLines,
  newPaymentBody,
  newPaymentForm,
  parseAmount,
  paymentFields,
  paymentLimit,
  validatePaymentForm,
} from './paymentRules.ts'
import type { OrderBalance } from '../../shared/api/types.ts'
import { priceText } from './workItemRules.ts'

const owed: OrderBalance = {
  work_cents: 100000,
  storage_cents: 0,
  charged_cents: 100000,
  paid_cents: 60000,
  due_cents: 40000,
}

const MAX_CENTS = 9_999_999_999

describe('typed amount of a payment', () => {
  it.each([
    ['1', 100],
    ['0.01', 1],
    ['1250.50', 125050],
    ['1250.5', 125050],
    ['19.99', 1999],
    ['1.15', 115],
    ['99999999.99', MAX_CENTS],
  ])('reads "%s" as %i whole cents', (typed, cents) => {
    expect(parseAmount(typed)).toBe(cents)
  })

  it.each(['', '0', '0.00', '-5', '1,250.50', '12.345', '1.', '.5', '1e3', ' 10', '$10', '100000000', 'abc'])(
    'refuses "%s"',
    (typed) => {
      expect(parseAmount(typed)).toBeNull()
    },
  )

  test.prop([fc.integer({ min: 1, max: MAX_CENTS })])('reads back any amount written as pesos', (cents) => {
    expect(parseAmount(priceText(cents))).toBe(cents)
  })

  test.prop([fc.integer({ min: 0, max: 99_999_999 }), fc.integer({ min: 1, max: 9 })])(
    'takes one decimal as tenths of a peso',
    (pesos, tenths) => {
      expect(parseAmount(`${pesos}.${tenths}`)).toBe(pesos * 100 + tenths * 10)
    },
  )

  test.prop([fc.oneof(fc.string(), fc.stringMatching(/^[0-9]{0,9}(\.[0-9]{0,3})?$/))])(
    'answers whole cents the backend takes, or nothing',
    (typed) => {
      const cents = parseAmount(typed) ?? 1

      expect(Number.isInteger(cents)).toBe(true)
      expect(cents).toBeGreaterThanOrEqual(1)
      expect(cents).toBeLessThanOrEqual(MAX_CENTS)
    },
  )
})

describe('payment form', () => {
  const valid = { method: 'cash', amount: '1250.50', paid_at: '' }

  it('offers the four methods, the amount with what is owed and an optional date', () => {
    expect(paymentFields(owed)).toMatchObject([
      {
        key: 'method',
        label: 'Forma de pago',
        choices: [
          { value: 'cash', label: 'Efectivo' },
          { value: 'card', label: 'Tarjeta' },
          { value: 'transfer', label: 'Transferencia' },
          { value: 'other', label: 'Otro' },
        ],
      },
      { key: 'amount', label: 'Monto', hint: 'En pesos, por ejemplo 1250.50. Por pagar: $400.00.' },
      {
        key: 'paid_at',
        label: 'Fecha del pago',
        type: 'datetime-local',
        hint: 'Vacía significa ahora.',
        optional: true,
      },
    ])
  })

  it('starts on the payment method of the order, or on cash', () => {
    expect(newPaymentForm(null)).toEqual({ method: 'cash', amount: '', paid_at: '' })
    expect(newPaymentForm('transfer')).toEqual({ method: 'transfer', amount: '', paid_at: '' })
  })

  it('asks for an amount the backend takes', () => {
    expect(validatePaymentForm(valid, null)).toEqual({})
    expect(validatePaymentForm({ ...valid, amount: '' }, null)).toEqual({ amount: 'Escribe el monto' })
    expect(validatePaymentForm({ ...valid, amount: '0' }, null)).toEqual({
      amount: 'El monto va en pesos, mayor a cero, con hasta dos decimales y sin comas; máximo 99999999.99',
    })
  })

  it('reads what the customer paid over as a balance in their favor', () => {
    expect(paymentFields({ ...owed, due_cents: -2550 })[1]?.hint).toBe(
      'En pesos, por ejemplo 1250.50. Saldo a favor del cliente: $25.50.',
    )
  })

  it('limits the payment to what is owed only once the price is final', () => {
    const statuses = ['received', 'diagnosing', 'awaiting_approval', 'in_progress'] as const
    expect(statuses.map((status) => paymentLimit(status, owed))).toEqual([null, null, null, null])
    expect(
      (['finished', 'notified', 'delivered'] as const).map((status) => paymentLimit(status, owed)),
    ).toEqual([40000, 40000, 40000])
  })

  it('refuses more than the limit, and everything when nothing is owed', () => {
    const typed = (amount: string) => ({ ...valid, amount })

    expect(validatePaymentForm(typed('400'), 40000)).toEqual({})
    expect(validatePaymentForm(typed('400.01'), 40000)).toEqual({
      amount: 'El pago no puede ser mayor a $400.00',
    })
    for (const limit of [0, -2550]) {
      expect(validatePaymentForm(typed('0.01'), limit)).toEqual({
        amount: 'La orden no tiene saldo por pagar',
      })
    }
    expect(validatePaymentForm(typed('99999999.99'), null)).toEqual({})
  })

  it('sends whole cents, and the date only when one was chosen', () => {
    expect(newPaymentBody(valid)).toEqual({ method: 'cash', amount_cents: 125050 })
    expect(newPaymentBody({ method: 'card', amount: '10', paid_at: '2026-12-15T10:30' })).toEqual({
      method: 'card',
      amount_cents: 1000,
      paid_at: new Date('2026-12-15T10:30').toISOString(),
    })
  })
})

describe('balance of an order', () => {
  it('lists what is charged, what was paid and what is left', () => {
    expect(
      balanceLines({
        work_cents: 215050,
        storage_cents: 30000,
        charged_cents: 245050,
        paid_cents: 100000,
        due_cents: 145050,
      }),
    ).toEqual([
      ['Trabajos', '$2,150.50'],
      ['Resguardo', '$300.00'],
      ['Total a cobrar', '$2,450.50'],
      ['Pagado', '$1,000.00'],
      ['Por pagar', '$1,450.50'],
    ])
  })

  it('reads a negative rest as a balance in favor of the customer', () => {
    const lines = balanceLines({
      work_cents: 10000,
      storage_cents: 0,
      charged_cents: 10000,
      paid_cents: 12550,
      due_cents: -2550,
    })

    expect(lines.at(-1)).toEqual(['Saldo a favor del cliente', '$25.50'])
  })

  it('shows a paid order as nothing left to pay', () => {
    const lines = balanceLines({
      work_cents: 10000,
      storage_cents: 0,
      charged_cents: 10000,
      paid_cents: 10000,
      due_cents: 0,
    })

    expect(lines.at(-1)).toEqual(['Por pagar', '$0.00'])
  })
})
