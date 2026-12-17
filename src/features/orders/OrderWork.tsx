import { Ban, Plus, Wrench } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../shared/api/client.ts'
import type { OrderTotals, WorkItem, WorkStatus } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert, ROW_ACTIONS } from '../../shared/ui/DataTable.tsx'
import { LONGEST_PAGE } from '../../shared/ui/listQuery.ts'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, ROW_BUTTON, ROW_BUTTON_DANGER } from '../../shared/ui/styles.ts'
import { SectionCard } from '../../shared/ui/SectionCard.tsx'
import { TextForm } from '../../shared/ui/TextForm.tsx'
import {
  CANCEL_FIELDS,
  type CancelFormValues,
  EMPTY_CANCEL_FORM,
  isUnfinished,
  NEW_WORK_ITEM_FORM,
  newWorkItemBody,
  validateCancelForm,
  validateWorkItemForm,
  workItemChanges,
  workItemFields,
  type WorkItemFormValues,
  workItemFormValues,
} from './workItemRules.ts'
import { WorkItemsTable } from './WorkItemsTable.tsx'

type Panel = { kind: 'closed' } | { kind: 'add' } | { kind: 'edit' | 'cancel'; itemId: string }

const CLOSED: Panel = { kind: 'closed' }

interface WorkItemFormProps {
  /** The item being edited; null for a new one. */
  item: WorkItem | null
  saving: boolean
  onSubmit: (values: WorkItemFormValues) => void
  onCancel: () => void
}

/** The form of one work item. It reads the active workers when it opens, so the list is the current one. */
function WorkItemForm({ item, saving, onSubmit, onCancel }: WorkItemFormProps) {
  const workers = useLoaded('active', () =>
    api.GET('/api/v1/workers', { params: { query: { limit: LONGEST_PAGE, active: true } } }),
  )

  if (workers.state === null) return <LoadingScreen />

  if (workers.state.data === null) {
    return (
      <>
        <ErrorAlert message={`No se pudieron cargar los trabajadores. ${workers.state.error}`} />
        <div className="flex gap-3">
          <button type="button" onClick={workers.reload} className={BUTTON_PRIMARY}>
            Reintentar
          </button>
          <button type="button" onClick={onCancel} className={BUTTON_SECONDARY}>
            Cancelar
          </button>
        </div>
      </>
    )
  }

  return (
    <TextForm
      fields={workItemFields(workers.state.data.items, item)}
      initialValues={item ? workItemFormValues(item) : NEW_WORK_ITEM_FORM}
      validate={validateWorkItemForm}
      saving={saving}
      onSubmit={onSubmit}
      onCancel={onCancel}
    />
  )
}

interface OrderWorkProps {
  orderId: string
  /** The work items the order has now, by position. */
  items: readonly WorkItem[]
  /** The totals of those items, as the backend computed them. */
  totals: OrderTotals
  /** Whether the order still takes changes. */
  editable: boolean
  /** Called after every accepted change, so the order is read again. */
  onChanged: () => void
}

/** The "Trabajo solicitado" block of the paper order: what is done to the vehicle, by whom and for how much. */
export function OrderWork({ orderId, items, totals, editable, onChanged }: OrderWorkProps) {
  const [panel, setPanel] = useState<Panel>(CLOSED)
  const change = useChange()
  const path = { order_id: orderId }
  // An item that left the list while its form was open takes its form with it.
  const chosenIndex = 'itemId' in panel ? items.findIndex((item) => item.id === panel.itemId) : -1
  const chosen = items[chosenIndex]

  function open(next: Panel) {
    change.clearError()
    setPanel(next)
  }

  /** Closes the form and asks for the stored items and totals when the change was accepted. */
  function settle(accepted: boolean) {
    if (!accepted) return
    setPanel(CLOSED)
    onChanged()
  }

  async function add(values: WorkItemFormValues) {
    settle(
      await change.send(() =>
        api.POST('/api/v1/orders/{order_id}/work-items', { params: { path }, body: newWorkItemBody(values) }),
      ),
    )
  }

  async function update(item: WorkItem, values: WorkItemFormValues) {
    const body = workItemChanges(item, values)
    if (Object.keys(body).length === 0) {
      open(CLOSED)
      return
    }
    settle(
      await change.send(
        () =>
          api.PATCH('/api/v1/orders/{order_id}/work-items/{item_id}', {
            params: { path: { ...path, item_id: item.id } },
            body,
          }),
        item.id,
      ),
    )
  }

  function sendStatus(item: WorkItem, body: { status: WorkStatus; reason?: string }) {
    return change.send(
      () =>
        api.POST('/api/v1/orders/{order_id}/work-items/{item_id}/status', {
          params: { path: { ...path, item_id: item.id } },
          body,
        }),
      item.id,
    )
  }

  async function move(item: WorkItem, status: WorkStatus) {
    if (await sendStatus(item, { status })) onChanged()
  }

  async function cancel(item: WorkItem, { reason }: CancelFormValues) {
    settle(await sendStatus(item, { status: 'cancelled', reason }))
  }

  function actionsOf(item: WorkItem, number: number) {
    if (item.status === 'cancelled') return null
    const unfinished = isUnfinished(item.status)
    const busy = change.busyId === item.id
    // A step taken while the form of the item is open would leave that form on stale data.
    const held = busy || (panel.kind !== 'closed' && panel.kind !== 'add' && panel.itemId === item.id)
    return (
      <div className={ROW_ACTIONS}>
        {unfinished ? (
          <button
            type="button"
            aria-label={`Editar trabajo ${number}`}
            disabled={busy}
            onClick={() => open({ kind: 'edit', itemId: item.id })}
            className={ROW_BUTTON}
          >
            Editar
          </button>
        ) : null}
        {item.status === 'pending' ? (
          <button
            type="button"
            aria-label={`Iniciar trabajo ${number}`}
            disabled={held}
            onClick={() => void move(item, 'in_progress')}
            className={ROW_BUTTON}
          >
            Iniciar
          </button>
        ) : null}
        <button
          type="button"
          aria-label={`${unfinished ? 'Terminar' : 'Reabrir'} trabajo ${number}`}
          disabled={held}
          onClick={() => void move(item, unfinished ? 'done' : 'in_progress')}
          className={ROW_BUTTON}
        >
          {unfinished ? 'Terminar' : 'Reabrir'}
        </button>
        <button
          type="button"
          aria-label={`Cancelar trabajo ${number}`}
          disabled={held}
          onClick={() => open({ kind: 'cancel', itemId: item.id })}
          className={ROW_BUTTON_DANGER}
        >
          Cancelar
        </button>
      </div>
    )
  }

  return (
    <SectionCard
      id="trabajos"
      title="Trabajo solicitado"
      Icon={Wrench}
      description="Qué se le hace al vehículo, quién y por cuánto."
      action={
        editable && panel.kind === 'closed' ? (
          <button type="button" onClick={() => open({ kind: 'add' })} className={BUTTON_PRIMARY}>
            <Plus aria-hidden="true" className="size-4" />
            Agregar trabajo
          </button>
        ) : null
      }
    >
      {panel.kind === 'add' ? (
        <PanelSection title="Nuevo trabajo" Icon={Wrench}>
          <WorkItemForm
            item={null}
            saving={change.saving}
            onSubmit={(values) => void add(values)}
            onCancel={() => open(CLOSED)}
          />
        </PanelSection>
      ) : null}

      {chosen && panel.kind === 'edit' ? (
        <PanelSection key={chosen.id} title={`Editar trabajo ${chosenIndex + 1}`}>
          <WorkItemForm
            item={chosen}
            saving={change.saving}
            onSubmit={(values) => void update(chosen, values)}
            onCancel={() => open(CLOSED)}
          />
        </PanelSection>
      ) : null}

      {chosen && panel.kind === 'cancel' ? (
        <PanelSection key={chosen.id} title={`Cancelar trabajo ${chosenIndex + 1}`} Icon={Ban}>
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

      <WorkItemsTable items={items} totals={totals} renderActions={editable ? actionsOf : undefined} />
    </SectionCard>
  )
}
