import { useId, useRef, useState } from 'react'
import { api } from '../../shared/api/client.ts'
import type { OrderBalance, OrderStatus, Payment, PaymentMethod } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { newRequestId } from '../../shared/requestId.ts'
import {
  DataTable,
  ErrorAlert,
  TABLE_ACTIONS_CELL,
  TABLE_CELL,
  TABLE_NUMBER_CELL,
  TABLE_ROW,
  TABLE_TEXT_CELL,
} from '../../shared/ui/DataTable.tsx'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import { BUTTON_PRIMARY, ROW_BUTTON_DANGER, SECTION_TITLE } from '../../shared/ui/styles.ts'
import { TextForm } from '../../shared/ui/TextForm.tsx'
import { formatMoment, paymentMethodLabel } from './orderLabels.ts'
import {
  balanceLines,
  newPaymentBody,
  newPaymentForm,
  paymentFields,
  type PaymentFormValues,
  paymentLimit,
  validatePaymentForm,
} from './paymentRules.ts'
import {
  CANCEL_FIELDS,
  type CancelFormValues,
  EMPTY_CANCEL_FORM,
  formatCents,
  validateCancelForm,
} from './workItemRules.ts'

const HEADERS = ['N.º', 'Fecha', 'Forma de pago', 'Monto', 'Recibió', 'Estado', 'Acciones']

type Panel = { kind: 'closed' } | { kind: 'add' } | { kind: 'cancel'; paymentId: string }

const CLOSED: Panel = { kind: 'closed' }

const isCancelled = (payment: Payment) => payment.cancelled_at !== null

function statusText(payment: Payment): string {
  if (!isCancelled(payment)) return 'Vigente'
  return payment.cancel_reason ? `Cancelado: ${payment.cancel_reason}` : 'Cancelado'
}

interface OrderPaymentsProps {
  orderId: string
  /** The status of the order: a cancelled one takes no payments, and from the end of the work on only what is owed. */
  status: OrderStatus
  /** The way of paying agreed at the reception; a new payment starts on it. */
  agreedMethod: PaymentMethod | null
  /** Every payment of the order, oldest first, the cancelled ones included. */
  payments: readonly Payment[]
  /** What is charged, paid and left, as the backend computed it. */
  balance: OrderBalance
  /** Called after every accepted change, so the order is read again. */
  onChanged: () => void
}

/** The money received for the order and what is left to pay. A payment is never deleted: it is cancelled with a reason. */
export function OrderPayments({
  orderId,
  status,
  agreedMethod,
  payments,
  balance,
  onChanged,
}: OrderPaymentsProps) {
  const [panel, setPanel] = useState<Panel>(CLOSED)
  const change = useChange()
  const titleId = useId()
  // The payment last sent from the open form. Sent again as it was, it keeps its id and is taken once.
  const sent = useRef<{ data: string; id: string } | null>(null)
  const takesPayments = status !== 'cancelled'
  // A payment that left the list while its form was open takes its form with it.
  const chosenIndex =
    panel.kind === 'cancel' ? payments.findIndex((payment) => payment.id === panel.paymentId) : -1
  const chosen = payments[chosenIndex]
  const cancelling = chosen !== undefined && !isCancelled(chosen)
  const adding = takesPayments && panel.kind === 'add'

  function open(next: Panel) {
    sent.current = null
    change.clearError()
    setPanel(next)
  }

  /** Closes the form and asks for the stored payments and balance when the change was accepted. */
  function settle(accepted: boolean) {
    if (!accepted) return
    setPanel(CLOSED)
    onChanged()
  }

  async function add(values: PaymentFormValues) {
    const body = newPaymentBody(values)
    const data = JSON.stringify(body)
    if (sent.current?.data !== data) sent.current = { data, id: newRequestId() }
    const { id } = sent.current
    settle(
      await change.send(() =>
        api.POST('/api/v1/orders/{order_id}/payments', {
          params: { path: { order_id: orderId } },
          body: { ...body, request_id: id },
        }),
      ),
    )
  }

  function leaveNewPayment() {
    // A payment that failed may have been taken all the same: the stored ones are read before another is written.
    if (change.error !== null) onChanged()
    open(CLOSED)
  }

  async function cancel(payment: Payment, { reason }: CancelFormValues) {
    const accepted = await change.send(
      () =>
        api.POST('/api/v1/orders/{order_id}/payments/{payment_id}/cancel', {
          params: { path: { order_id: orderId, payment_id: payment.id } },
          body: { reason },
        }),
      payment.id,
    )
    // A refusal may mean the payment changed elsewhere: the stored payments are read again either way.
    if (accepted) settle(true)
    else onChanged()
  }

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 id={titleId} className={SECTION_TITLE}>
          Pagos
        </h2>
        {takesPayments && !adding && !cancelling ? (
          <button type="button" onClick={() => open({ kind: 'add' })} className={BUTTON_PRIMARY}>
            Registrar pago
          </button>
        ) : null}
      </div>

      {adding ? (
        <PanelSection title="Nuevo pago">
          <TextForm
            fields={paymentFields(balance)}
            initialValues={newPaymentForm(agreedMethod)}
            validate={(values) => validatePaymentForm(values, paymentLimit(status, balance))}
            saving={change.saving}
            onSubmit={(values) => void add(values)}
            onCancel={leaveNewPayment}
          />
        </PanelSection>
      ) : null}

      {cancelling ? (
        <PanelSection key={chosen.id} title={`Cancelar pago ${chosenIndex + 1}`}>
          <TextForm
            fields={CANCEL_FIELDS}
            initialValues={EMPTY_CANCEL_FORM}
            validate={validateCancelForm}
            saving={change.saving}
            onSubmit={(values) => void cancel(chosen, values)}
            onCancel={() => open(CLOSED)}
          />
        </PanelSection>
      ) : null}

      <ErrorAlert message={change.error} />

      {payments.length === 0 ? (
        <p className="text-sm text-ink-muted">Sin pagos registrados.</p>
      ) : (
        <DataTable headers={HEADERS} numeric={['Monto']}>
          {payments.map((payment, index) => (
            <tr key={payment.id} className={isCancelled(payment) ? `${TABLE_ROW} text-ink-muted` : TABLE_ROW}>
              <td className={TABLE_CELL}>{index + 1}</td>
              <td className={TABLE_CELL}>{formatMoment(payment.paid_at)}</td>
              <td className={TABLE_CELL}>{paymentMethodLabel(payment.method)}</td>
              <td className={TABLE_NUMBER_CELL}>
                <span className={isCancelled(payment) ? 'line-through' : undefined}>
                  {formatCents(payment.amount_cents)}
                </span>
              </td>
              <td className={TABLE_CELL}>{payment.received_by_name}</td>
              <td className={TABLE_TEXT_CELL}>{statusText(payment)}</td>
              <td className={TABLE_ACTIONS_CELL}>
                {isCancelled(payment) ? null : (
                  <button
                    type="button"
                    aria-label={`Cancelar pago ${index + 1}`}
                    // A second form for the same payment, or one over a change on its way, has nothing to act on.
                    disabled={change.busyId === payment.id || chosen?.id === payment.id}
                    onClick={() => open({ kind: 'cancel', paymentId: payment.id })}
                    className={ROW_BUTTON_DANGER}
                  >
                    Cancelar
                  </button>
                )}
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      <ul aria-label="Saldo" className="flex flex-wrap justify-end gap-x-6 gap-y-1 text-sm">
        {balanceLines(balance).map(([label, amount]) => (
          <li key={label}>
            <span className="font-medium text-ink-muted">{label}</span> {amount}
          </li>
        ))}
      </ul>
    </section>
  )
}
