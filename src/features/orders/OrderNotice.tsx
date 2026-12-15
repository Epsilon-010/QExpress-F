import { useId, useState } from 'react'
import { api } from '../../shared/api/client.ts'
import type { Notice, OrderStatus, OrderStorage } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import { BUTTON_PRIMARY, SECTION_TITLE } from '../../shared/ui/styles.ts'
import { TextForm } from '../../shared/ui/TextForm.tsx'
import {
  NEW_NOTICE_FORM,
  newNoticeBody,
  NOTICE_FIELDS,
  type NoticeFormValues,
  noticeLine,
  storageLines,
  validateNoticeForm,
} from './noticeRules.ts'
import { isClosed, takesNotice } from './orderStatusRules.ts'

/** The rule printed on the paper order. The amounts are fixed; what is charged comes from the backend. */
const STORAGE_RULE =
  'Después del aviso el cliente tiene 3 días para recoger el vehículo; después se cobran $150 por día.'

interface OrderNoticeProps {
  orderId: string
  /** The status of the order: only a finished or notified one takes a notice. */
  status: OrderStatus
  /** The notices given so far, oldest first. */
  notices: readonly Notice[]
  /** The storage of the vehicle, as the backend computed it. */
  storage: OrderStorage
  /** Called after every recorded notice, so the order is read again. */
  onChanged: () => void
}

/** The "Notificación" block of the paper order: when the customer was told and what the storage costs. */
export function OrderNotice({ orderId, status, notices, storage, onChanged }: OrderNoticeProps) {
  const [adding, setAdding] = useState(false)
  const change = useChange()
  const titleId = useId()
  const ready = takesNotice(status)

  function show(next: boolean) {
    change.clearError()
    setAdding(next)
  }

  async function record(values: NoticeFormValues) {
    const accepted = await change.send(() =>
      api.POST('/api/v1/orders/{order_id}/notifications', {
        params: { path: { order_id: orderId } },
        body: newNoticeBody(values),
      }),
    )
    if (!accepted) return
    setAdding(false)
    onChanged()
  }

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 id={titleId} className={SECTION_TITLE}>
          Aviso al cliente
        </h2>
        {ready && !adding ? (
          <button type="button" onClick={() => show(true)} className={BUTTON_PRIMARY}>
            Registrar aviso
          </button>
        ) : null}
      </div>
      <p className="text-sm text-ink-muted">{STORAGE_RULE}</p>
      {!ready && !isClosed(status) ? (
        <p className="text-sm text-ink-muted">El aviso se registra cuando el trabajo está terminado.</p>
      ) : null}

      {ready && adding ? (
        <PanelSection title="Nuevo aviso">
          <TextForm
            fields={NOTICE_FIELDS}
            initialValues={NEW_NOTICE_FORM}
            validate={validateNoticeForm}
            saving={change.saving}
            onSubmit={(values) => void record(values)}
            onCancel={() => show(false)}
          />
        </PanelSection>
      ) : null}

      <ErrorAlert message={change.error} />

      {notices.length === 0 ? (
        <p className="text-sm text-ink-muted">Sin avisos registrados.</p>
      ) : (
        <ul aria-label="Avisos" className="flex flex-col gap-1 text-sm">
          {notices.map((notice) => (
            <li key={notice.id}>{noticeLine(notice)}</li>
          ))}
        </ul>
      )}

      {storageLines(storage).map((line) => (
        <p key={line} className="text-sm">
          {line}
        </p>
      ))}
    </section>
  )
}
