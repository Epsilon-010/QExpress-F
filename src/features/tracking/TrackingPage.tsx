import { type ReactNode, useId } from 'react'
import { useParams } from 'react-router'
import { api } from '../../shared/api/client.ts'
import type { OrderStatus, TrackedOrder } from '../../shared/api/types.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { DISPLAY, PAGE_TITLE, SECTION_TITLE } from '../../shared/ui/styles.ts'
import { damageTypeLabel, viewLabel } from '../orders/damageRules.ts'
import { DamageViews } from '../orders/DamageViews.tsx'
import { folioLabel, formatMoment, statusLabel } from '../orders/orderLabels.ts'
import { workStatusLabel } from '../orders/workItemRules.ts'

/** The staff reads "Cliente avisado"; for the customer that same step means the vehicle is ready. */
const customerStatus = (status: OrderStatus): string =>
  status === 'notified' ? 'Listo para recoger' : statusLabel(status)

const vehicleData = (order: TrackedOrder): readonly [label: string, value: string | null][] => [
  ['Placas', order.vehicle.plates],
  ['Color', order.vehicle.color],
  ['Ingreso', formatMoment(order.received_at)],
  ['Entrega prometida', order.promised_at && formatMoment(order.promised_at)],
  ['Entrega', order.delivered_at && formatMoment(order.delivered_at)],
]

/** What the customer sees with the private link: read only and outside the session of the staff. */
export function TrackingPage() {
  const { token = '' } = useParams()
  const { state } = useLoaded(token, () =>
    api.GET('/api/v1/tracking/{token}', { params: { path: { token } } }),
  )

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      {/* A private link must not end up in a search engine. */}
      <meta name="robots" content="noindex, nofollow" />
      {state === null ? <LoadingScreen /> : <ErrorAlert message={state.error} />}
      {state?.data ? <OrderProgress order={state.data} /> : null}
    </main>
  )
}

function OrderProgress({ order }: { order: TrackedOrder }) {
  const marks = order.damage.map((damage, index) => ({ ...damage, id: String(index) }))

  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="text-sm text-ink-muted">Orden {folioLabel(order.folio_number)}</p>
        <h1 className={PAGE_TITLE}>
          {order.vehicle.brand} {order.vehicle.model}
        </h1>
      </header>

      <output
        aria-label="Estado del vehículo"
        className={`${DISPLAY} rounded-2xl bg-linear-to-br from-accent to-wine p-6 text-3xl text-accent-ink`}
      >
        {customerStatus(order.status)}
      </output>

      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
        {vehicleData(order).map(([label, value]) =>
          value ? (
            <div key={label} className="contents">
              <dt className="font-medium text-ink-muted">{label}</dt>
              <dd>{value}</dd>
            </div>
          ) : null,
        )}
      </dl>

      <ListSection
        title="Seguimiento"
        lines={order.timeline.map(
          (step) => `${customerStatus(step.status)} · ${formatMoment(step.changed_at)}`,
        )}
      />
      <ListSection
        title="Trabajos"
        lines={order.work.map((work) => `${work.description} · ${workStatusLabel(work.status)}`)}
        empty="Todavía no hay trabajos registrados."
      />
      {marks.length > 0 ? (
        <ListSection
          title="Daños al ingresar"
          lines={marks.map(
            (mark, index) => `${index + 1}. ${damageTypeLabel(mark.damage_type)} · ${viewLabel(mark.view)}`,
          )}
        >
          <DamageViews marks={marks} />
        </ListSection>
      ) : null}
    </>
  )
}

interface ListSectionProps {
  title: string
  lines: readonly string[]
  /** Shown in place of the list when there are no lines. */
  empty?: string
  children?: ReactNode
}

function ListSection({ title, lines, empty, children }: ListSectionProps) {
  const titleId = useId()
  // Two lines can read the same, so each one is told apart by its place; the list never changes order.
  const items = lines.map((text, place) => ({ text, key: `${place}-${text}` }))

  return (
    <section className="flex flex-col gap-3">
      <h2 id={titleId} className={SECTION_TITLE}>
        {title}
      </h2>
      {children}
      {items.length === 0 ? (
        <p className="text-sm text-ink-muted">{empty}</p>
      ) : (
        <ol aria-labelledby={titleId} className="flex flex-col gap-1 text-sm">
          {items.map((item) => (
            <li key={item.key}>{item.text}</li>
          ))}
        </ol>
      )}
    </section>
  )
}
