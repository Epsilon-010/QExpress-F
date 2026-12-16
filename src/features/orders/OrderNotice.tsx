import { Ban, BellRing } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../shared/api/client.ts'
import type { Notice, OrderStatus, OrderStorage } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import { BUTTON_PRIMARY, ROW_BUTTON_DANGER } from '../../shared/ui/styles.ts'
import { SectionCard } from '../../shared/ui/SectionCard.tsx'
import { TextForm } from '../../shared/ui/TextForm.tsx'
import {
  isCancelled,
  NEW_NOTICE_FORM,
  newNoticeBody,
  NOTICE_FIELDS,
  type NoticeFormValues,
  noticeLine,
  storageLines,
  validateNoticeForm,
} from './noticeRules.ts'
import { isClosed, takesNotice } from './orderStatusRules.ts'
import {
  CANCEL_FIELDS,
  type CancelFormValues,
  EMPTY_CANCEL_FORM,
  validateCancelForm,
} from './workItemRules.ts'

type Panel = { kind: 'closed' } | { kind: 'add' } | { kind: 'cancel'; noticeId: string }

const CLOSED: Panel = { kind: 'closed' }

/** The rule printed on the paper order. The amounts are fixed; what is charged comes from the backend. */
const STORAGE_RULE =
  'Después del aviso el cliente tiene 3 días para recoger el vehículo; después se cobran $150 por día.'

interface OrderNoticeProps {
  orderId: string
  /** The status of the order: only a finished or notified one takes a notice. */
  status: OrderStatus
  /** The notices given so far, oldest first, the cancelled ones included. */
  notices: readonly Notice[]
  /** The storage of the vehicle, as the backend computed it. */
  storage: OrderStorage
  /** Called after every accepted change, so the order is read again. */
  onChanged: () => void
}

/**
 * The "Notificación" block of the paper order: when the customer was told and what the storage costs.
 * A notice is never deleted: one written by mistake is cancelled with a reason, even on a closed order.
 */
export function OrderNotice({ orderId, status, notices, storage, onChanged }: OrderNoticeProps) {
  const [panel, setPanel] = useState<Panel>(CLOSED)
  const change = useChange()
  const ready = takesNotice(status)
  const adding = ready && panel.kind === 'add'
  // A notice that was cancelled elsewhere while its form was open takes its form with it.
  const chosenIndex =
    panel.kind === 'cancel' ? notices.findIndex((notice) => notice.id === panel.noticeId) : -1
  const chosen = notices[chosenIndex]
  const cancelling = chosen !== undefined && !isCancelled(chosen)

  function open(next: Panel) {
    change.clearError()
    setPanel(next)
  }

  async function record(values: NoticeFormValues) {
    const accepted = await change.send(() =>
      api.POST('/api/v1/orders/{order_id}/notifications', {
        params: { path: { order_id: orderId } },
        body: newNoticeBody(values),
      }),
    )
    if (!accepted) return
    setPanel(CLOSED)
    onChanged()
  }

  async function cancel(notice: Notice, { reason }: CancelFormValues) {
    const accepted = await change.send(
      () =>
        api.POST('/api/v1/orders/{order_id}/notifications/{notification_id}/cancel', {
          params: { path: { order_id: orderId, notification_id: notice.id } },
          body: { reason },
        }),
      notice.id,
    )
    if (accepted) setPanel(CLOSED)
    // A refusal may mean the notice changed elsewhere: the stored notices are read again either way.
    onChanged()
  }

  return (
    <SectionCard
      id="aviso"
      title="Aviso al cliente"
      Icon={BellRing}
      description={STORAGE_RULE}
      action={
        ready && !adding && !cancelling ? (
          <button type="button" onClick={() => open({ kind: 'add' })} className={BUTTON_PRIMARY}>
            Registrar aviso
          </button>
        ) : null
      }
    >
      {!ready && !isClosed(status) ? (
        <p className="text-sm text-ink-muted">El aviso se registra cuando el trabajo está terminado.</p>
      ) : null}

      {adding ? (
        <PanelSection title="Nuevo aviso" Icon={BellRing}>
          <TextForm
            fields={NOTICE_FIELDS}
            initialValues={NEW_NOTICE_FORM}
            validate={validateNoticeForm}
            saving={change.saving}
            onSubmit={(values) => void record(values)}
            onCancel={() => open(CLOSED)}
          />
        </PanelSection>
      ) : null}

      {cancelling ? (
        <PanelSection key={chosen.id} title={`Cancelar aviso ${chosenIndex + 1}`} Icon={Ban}>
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

      {notices.length === 0 ? (
        <p className="text-sm text-ink-muted">Sin avisos registrados.</p>
      ) : (
        <ul aria-label="Avisos" className="flex flex-col gap-2 text-sm">
          {notices.map((notice, index) => (
            <li
              key={notice.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-canvas px-4 py-2.5"
            >
              <span className={isCancelled(notice) ? 'text-ink-muted' : undefined}>{noticeLine(notice)}</span>
              {isCancelled(notice) ? null : (
                <button
                  type="button"
                  aria-label={`Cancelar aviso ${index + 1}`}
                  disabled={change.busyId === notice.id || chosen?.id === notice.id}
                  onClick={() => open({ kind: 'cancel', noticeId: notice.id })}
                  className={ROW_BUTTON_DANGER}
                >
                  Cancelar aviso
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* A cancelled order owes no storage, whatever its days were. */}
      {(status === 'cancelled' ? [] : storageLines(storage)).map((line) => (
        <p key={line} className="text-sm">
          {line}
        </p>
      ))}
    </SectionCard>
  )
}
