import { useId, useState } from 'react'
import { api } from '../../shared/api/client.ts'
import type { TrackingLink } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import {
  BUTTON_DANGER,
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  INPUT,
  LINK,
  PANEL,
  SECTION_TITLE,
} from '../../shared/ui/styles.ts'
import { formatMoment } from './orderLabels.ts'

interface OrderTrackingLinkProps {
  orderId: string
  /** The link the order has now; null until one is generated. */
  link: TrackingLink | null
  /** Called after a link is generated, so the order is read again. */
  onChanged: () => void
}

/**
 * The private link the customer follows the vehicle with. The first one takes a click; replacing
 * one is confirmed, because the link already sent to the customer stops working.
 */
export function OrderTrackingLink({ orderId, link, onChanged }: OrderTrackingLinkProps) {
  const [replacing, setReplacing] = useState(false)
  const change = useChange()
  const titleId = useId()

  async function generate() {
    const accepted = await change.send(() =>
      api.POST('/api/v1/orders/{order_id}/tracking-link', { params: { path: { order_id: orderId } } }),
    )
    if (!accepted) return
    setReplacing(false)
    onChanged()
  }

  function show(next: boolean) {
    change.clearError()
    setReplacing(next)
  }

  return (
    <section aria-labelledby={titleId} className={`${PANEL} flex flex-col gap-4 p-6`}>
      <div className="flex items-center justify-between gap-4">
        <h2 id={titleId} className={SECTION_TITLE}>
          Enlace del cliente
        </h2>
        {link === null ? (
          <button
            type="button"
            disabled={change.saving}
            onClick={() => void generate()}
            className={BUTTON_PRIMARY}
          >
            Generar enlace
          </button>
        ) : null}
        {link !== null && !replacing ? (
          <button type="button" onClick={() => show(true)} className={BUTTON_SECONDARY}>
            Generar enlace nuevo
          </button>
        ) : null}
      </div>
      <p className="text-sm text-ink-muted">
        Con este enlace el cliente ve el estado de su vehículo, sin cuenta ni precios.
      </p>

      {replacing ? (
        <div className="flex flex-col gap-3 rounded-lg bg-canvas p-4">
          <p className="text-sm">
            El enlace anterior dejará de funcionar. Tendrás que enviar el nuevo al cliente.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={change.saving}
              onClick={() => void generate()}
              className={BUTTON_DANGER}
            >
              Reemplazar enlace
            </button>
            <button
              type="button"
              disabled={change.saving}
              onClick={() => show(false)}
              className={BUTTON_SECONDARY}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : null}

      <ErrorAlert message={change.error} />

      {link === null ? (
        <p className="text-sm text-ink-muted">Esta orden todavía no tiene enlace.</p>
      ) : (
        <SharedLink key={link.url} link={link} />
      )}
    </section>
  )
}

/** The message ready to send. It stays selectable, for the browsers that do not let the page copy. */
function SharedLink({ link }: { link: TrackingLink }) {
  const [copied, setCopied] = useState('')
  const messageId = useId()

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(done)
    } catch {
      setCopied('No se pudo copiar. Selecciona el texto y cópialo a mano.')
    }
  }

  return (
    <div className="flex flex-col gap-3 text-sm">
      <label htmlFor={messageId} className="font-medium">
        Mensaje para el cliente
      </label>
      <textarea id={messageId} readOnly rows={3} value={link.message} className={INPUT} />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void copy(link.message, 'Mensaje copiado.')}
          className={BUTTON_PRIMARY}
        >
          Copiar mensaje
        </button>
        <button
          type="button"
          onClick={() => void copy(link.url, 'Enlace copiado.')}
          className={BUTTON_SECONDARY}
        >
          Copiar enlace
        </button>
        <output>{copied}</output>
      </div>
      <a href={link.url} target="_blank" rel="noreferrer" className={`${LINK} self-start break-all`}>
        {link.url}
      </a>
      <p className="text-ink-muted">Generado: {formatMoment(link.created_at)}</p>
    </div>
  )
}
