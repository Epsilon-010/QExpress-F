import { useId, useState } from 'react'
import { api } from '../../shared/api/client.ts'
import type { OrderStatus } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import { BUTTON_DANGER, BUTTON_SECONDARY, SECTION_TITLE } from '../../shared/ui/styles.ts'
import { TextForm } from '../../shared/ui/TextForm.tsx'
import { statusLabel } from './orderLabels.ts'
import {
  allowedTargets,
  EMPTY_STATUS_NOTE,
  moveLabel,
  moveTitle,
  statusChangeBody,
  statusNoteFields,
  type StatusNoteValues,
  takesNotice,
  validateStatusNote,
} from './orderStatusRules.ts'

interface OrderStatusPanelProps {
  orderId: string
  /** The status the order has now. */
  status: OrderStatus
  /** Whether some of the work is neither finished nor cancelled: the vehicle is not delivered until then. */
  unfinishedWork: boolean
  /** Called after every accepted move, so the order is read again. */
  onChanged: () => void
}

/**
 * Where the vehicle is in the workshop and the moves the order takes from there. Every move is
 * confirmed in a form that takes a note; cancelling asks for the reason.
 */
export function OrderStatusPanel({ orderId, status, unfinishedWork, onChanged }: OrderStatusPanelProps) {
  // The move being confirmed; null while none is.
  const [target, setTarget] = useState<OrderStatus | null>(null)
  const change = useChange()
  const titleId = useId()
  const offeredMoves = allowedTargets(status).filter((to) => to !== 'delivered' || !unfinishedWork)

  function choose(next: OrderStatus | null) {
    change.clearError()
    setTarget(next)
  }

  async function move(to: OrderStatus, values: StatusNoteValues) {
    const accepted = await change.send(() =>
      api.POST('/api/v1/orders/{order_id}/status', {
        params: { path: { order_id: orderId } },
        body: statusChangeBody(to, values),
      }),
    )
    if (!accepted) return
    setTarget(null)
    onChanged()
  }

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-2xl bg-linear-to-r from-wine to-canvas p-6"
    >
      <h2 id={titleId} className={SECTION_TITLE}>
        Estado de la orden
      </h2>
      <p className="text-sm">Estado actual: {statusLabel(status)}</p>
      {takesNotice(status) && unfinishedWork ? (
        <p className="text-sm text-ink-muted">
          Para entregar el vehículo, termina o cancela los trabajos sin terminar.
        </p>
      ) : null}

      {target === null ? (
        <div className="flex flex-wrap gap-2">
          {offeredMoves.map((offered) => (
            <button
              key={offered}
              type="button"
              onClick={() => choose(offered)}
              className={offered === 'cancelled' ? BUTTON_DANGER : BUTTON_SECONDARY}
            >
              {moveLabel(offered)}
            </button>
          ))}
        </div>
      ) : (
        <PanelSection key={target} title={moveTitle(target)}>
          <TextForm
            fields={statusNoteFields(target)}
            initialValues={EMPTY_STATUS_NOTE}
            validate={(values) => validateStatusNote(target, values)}
            saving={change.saving}
            onSubmit={(values) => void move(target, values)}
            onCancel={() => choose(null)}
          />
        </PanelSection>
      )}

      <ErrorAlert message={change.error} />
    </section>
  )
}
