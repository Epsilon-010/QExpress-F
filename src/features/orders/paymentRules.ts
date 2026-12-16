import type { OrderBalance, OrderStatus, PaymentCreate, PaymentMethod } from '../../shared/api/types.ts'
import { onlyErrors } from '../../shared/ui/fieldRules.ts'
import type { TextFormField } from '../../shared/ui/TextForm.tsx'
import { PAYMENT_METHODS, typedMoment } from './orderLabels.ts'
import { hasFinalPrice } from './orderStatusRules.ts'
import { formatCents, parseCents } from './workItemRules.ts'

// The same limits the backend enforces: from one cent to 99,999,999.99 pesos.
const AMOUNT_MAX_CENTS = 9_999_999_999
/** Whole pesos, then optionally a point and one or two decimals. */
const AMOUNT_SHAPE = /^([0-9]{1,8})(?:\.([0-9]{1,2}))?$/

/** The typed amount in whole cents, or null when it is not an amount the backend takes; a payment of nothing is none. */
export function parseAmount(text: string): number | null {
  const cents = parseCents(text, AMOUNT_SHAPE, AMOUNT_MAX_CENTS)
  return cents === 0 ? null : cents
}

type PaymentField = 'method' | 'amount' | 'paid_at'
export type PaymentFormValues = Record<PaymentField, string>

/** What is left to pay: owed by the customer, or a balance in their favor when they paid more than what is charged. */
function dueLine({ due_cents }: OrderBalance): [label: string, amount: string] {
  return due_cents < 0
    ? ['Saldo a favor del cliente', formatCents(-due_cents)]
    : ['Por pagar', formatCents(due_cents)]
}

/** The fields of the form, with what is left to pay next to the amount. */
export function paymentFields(balance: OrderBalance): readonly TextFormField<PaymentField>[] {
  return [
    { key: 'method', label: 'Forma de pago', choices: PAYMENT_METHODS, wide: true },
    {
      key: 'amount',
      label: 'Monto',
      hint: `En pesos, por ejemplo 1250.50. ${dueLine(balance).join(': ')}.`,
      prefix: '$',
      inputMode: 'decimal',
    },
    {
      key: 'paid_at',
      label: 'Fecha del pago',
      type: 'datetime-local',
      hint: 'Vacía significa ahora.',
      optional: true,
    },
  ]
}

/** The most an order takes in one payment, in cents: what is owed once its price is final, no limit before. */
export function paymentLimit(status: OrderStatus, balance: OrderBalance): number | null {
  return hasFinalPrice(status) ? balance.due_cents : null
}

/** An empty form on the way of paying agreed for the order, or on cash when none was written down. */
export function newPaymentForm(agreed: PaymentMethod | null): PaymentFormValues {
  return { method: agreed ?? 'cash', amount: '', paid_at: '' }
}

function amountError(value: string, limitCents: number | null): string | undefined {
  if (value === '') return 'Escribe el monto'
  const cents = parseAmount(value)
  if (cents === null) {
    return 'El monto va en pesos, mayor a cero, con hasta dos decimales y sin comas; máximo 99999999.99'
  }
  if (limitCents === null || cents <= limitCents) return undefined
  return limitCents > 0
    ? `El pago no puede ser mayor a ${formatCents(limitCents)}`
    : 'La orden no tiene saldo por pagar'
}

/** `limitCents` is the answer of `paymentLimit`. */
export function validatePaymentForm(values: PaymentFormValues, limitCents: number | null) {
  return onlyErrors({
    method: undefined,
    amount: amountError(values.amount, limitCents),
    paid_at: undefined,
  })
}

/** A new payment as the backend takes it: whole cents, and the date only when one was chosen. */
export function newPaymentBody(values: PaymentFormValues): PaymentCreate {
  const body: PaymentCreate = {
    method: PAYMENT_METHODS.find((known) => known.value === values.method)?.value ?? 'cash',
    amount_cents: parseAmount(values.amount) ?? 0,
  }
  if (values.paid_at !== '') body.paid_at = typedMoment(values.paid_at)
  return body
}

/** The balance as the backend computed it, line by line. */
export function balanceLines(balance: OrderBalance): readonly [label: string, amount: string][] {
  return [
    ['Trabajos', formatCents(balance.work_cents)],
    ['Resguardo', formatCents(balance.storage_cents)],
    ['Total a cobrar', formatCents(balance.charged_cents)],
    ['Pagado', formatCents(balance.paid_cents)],
    dueLine(balance),
  ]
}
