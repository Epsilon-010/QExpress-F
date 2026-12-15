import type { OrderBalance, PaymentCreate, PaymentMethod } from '../../shared/api/types.ts'
import { onlyErrors } from '../../shared/ui/fieldRules.ts'
import type { TextFormField } from '../../shared/ui/TextForm.tsx'
import { PAYMENT_METHODS, typedMoment } from './orderLabels.ts'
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

export const PAYMENT_FIELDS: readonly TextFormField<PaymentField>[] = [
  { key: 'method', label: 'Forma de pago', options: PAYMENT_METHODS },
  { key: 'amount', label: 'Monto', hint: 'En pesos, por ejemplo 1250.50.' },
  {
    key: 'paid_at',
    label: 'Fecha del pago',
    type: 'datetime-local',
    hint: 'Opcional. Vacía significa ahora.',
  },
]

/** An empty form on the way of paying agreed for the order, or on cash when none was written down. */
export function newPaymentForm(agreed: PaymentMethod | null): PaymentFormValues {
  return { method: agreed ?? 'cash', amount: '', paid_at: '' }
}

function amountError(value: string): string | undefined {
  if (value === '') return 'Escribe el monto'
  return parseAmount(value) === null
    ? 'El monto va en pesos, mayor a cero, con hasta dos decimales y sin comas; máximo 99999999.99'
    : undefined
}

export function validatePaymentForm(values: PaymentFormValues) {
  return onlyErrors({ method: undefined, amount: amountError(values.amount), paid_at: undefined })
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

/**
 * The balance as the backend computed it, line by line. What is left reads as owed by the customer,
 * or as a balance in their favor when they paid more than what is charged.
 */
export function balanceLines(balance: OrderBalance): readonly [label: string, amount: string][] {
  return [
    ['Trabajos', formatCents(balance.work_cents)],
    ['Resguardo', formatCents(balance.storage_cents)],
    ['Total a cobrar', formatCents(balance.charged_cents)],
    ['Pagado', formatCents(balance.paid_cents)],
    balance.due_cents < 0
      ? ['Saldo a favor del cliente', formatCents(-balance.due_cents)]
      : ['Por pagar', formatCents(balance.due_cents)],
  ]
}
