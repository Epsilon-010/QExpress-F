import { type MouseEvent, useId, useState } from 'react'
import { api } from '../../shared/api/client.ts'
import type { DamageMark, DamageView } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import {
  DataTable,
  ErrorAlert,
  ROW_ACTIONS,
  TABLE_ACTIONS_CELL,
  TABLE_CELL,
  TABLE_ROW,
  TABLE_TEXT_CELL,
} from '../../shared/ui/DataTable.tsx'
import { changedText, textOrDash } from '../../shared/ui/fieldRules.ts'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import { ROW_BUTTON, SECTION_TITLE } from '../../shared/ui/styles.ts'
import { TextForm } from '../../shared/ui/TextForm.tsx'
import { DamageMarker, DamageViews } from './DamageViews.tsx'
import {
  DAMAGE_FIELDS,
  type DamageFormValues,
  damageBody,
  damageFormValues,
  damageTypeLabel,
  NEW_DAMAGE_FORM,
  newDamageBody,
  pointInView,
  validateDamageForm,
  VIEW_CENTRE,
  type ViewPoint,
  viewLabel,
} from './damageRules.ts'

type Panel =
  { kind: 'closed' } | { kind: 'place'; view: DamageView; at: ViewPoint } | { kind: 'edit'; markId: string }

const CLOSED: Panel = { kind: 'closed' }
const HEADERS = ['N.º', 'Vista', 'Daño', 'Nota']

interface OrderDamageProps {
  orderId: string
  /** The marks the order has now, oldest first. */
  marks: readonly DamageMark[]
  /** Whether the order still takes changes. */
  editable: boolean
  /** Called after every accepted change, so the order is read again. */
  onChanged: () => void
}

/** The damage the vehicle already had on arrival, marked on the five views of the paper order. */
export function OrderDamage({ orderId, marks, editable, onChanged }: OrderDamageProps) {
  const [panel, setPanel] = useState<Panel>(CLOSED)
  const change = useChange()
  const titleId = useId()
  const path = { order_id: orderId }
  // A mark that was removed while its form was open is no longer in the list, and its form goes with it.
  const editedIndex = panel.kind === 'edit' ? marks.findIndex((mark) => mark.id === panel.markId) : -1
  const edited = marks[editedIndex]

  function open(next: Panel) {
    change.clearError()
    setPanel(next)
  }

  function pick(view: DamageView, event: MouseEvent<HTMLButtonElement>) {
    // A click made with the keyboard has no position: the mark goes to the centre of the view.
    const at =
      event.detail === 0
        ? VIEW_CENTRE
        : pointInView(event.currentTarget.getBoundingClientRect(), event.clientX, event.clientY)
    open({ kind: 'place', view, at })
  }

  /** Closes the form and asks for the stored marks when the change was accepted. */
  function settle(accepted: boolean) {
    if (!accepted) return
    setPanel(CLOSED)
    onChanged()
  }

  async function place(view: DamageView, at: ViewPoint, values: DamageFormValues) {
    settle(
      await change.send(() =>
        api.POST('/api/v1/orders/{order_id}/damage-marks', {
          params: { path },
          body: newDamageBody(view, at, values),
        }),
      ),
    )
  }

  async function update(mark: DamageMark, values: DamageFormValues) {
    const changes = changedText(mark, values)
    if (Object.keys(changes).length === 0) {
      setPanel(CLOSED)
      return
    }
    settle(
      await change.send(
        () =>
          api.PATCH('/api/v1/orders/{order_id}/damage-marks/{mark_id}', {
            params: { path: { ...path, mark_id: mark.id } },
            body: damageBody(changes),
          }),
        mark.id,
      ),
    )
  }

  async function remove(mark: DamageMark) {
    const accepted = await change.send(
      () =>
        api.DELETE('/api/v1/orders/{order_id}/damage-marks/{mark_id}', {
          params: { path: { ...path, mark_id: mark.id } },
        }),
      mark.id,
    )
    if (accepted) onChanged()
  }

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <h2 id={titleId} className={SECTION_TITLE}>
        Daños del vehículo
      </h2>
      {editable ? (
        <p className="text-sm text-ink-muted">Haz clic en una vista para marcar un daño que ya trae.</p>
      ) : null}

      <DamageViews
        marks={marks}
        renderOverlay={
          editable
            ? (view) => (
                <>
                  <button
                    type="button"
                    aria-label={`Marcar daño en ${viewLabel(view)}`}
                    onClick={(event) => pick(view, event)}
                    className="absolute inset-0 cursor-crosshair"
                  />
                  {panel.kind === 'place' && panel.view === view ? (
                    <DamageMarker at={panel.at} label="Marca nueva" pending>
                      +
                    </DamageMarker>
                  ) : null}
                </>
              )
            : undefined
        }
      />

      {panel.kind === 'place' ? (
        <PanelSection title={`Nueva marca en ${viewLabel(panel.view)}`}>
          <TextForm
            fields={DAMAGE_FIELDS}
            initialValues={NEW_DAMAGE_FORM}
            validate={validateDamageForm}
            saving={change.saving}
            onSubmit={(values) => void place(panel.view, panel.at, values)}
            onCancel={() => open(CLOSED)}
          />
        </PanelSection>
      ) : null}

      {edited ? (
        <PanelSection key={edited.id} title={`Editar marca ${editedIndex + 1}`}>
          <TextForm
            fields={DAMAGE_FIELDS}
            initialValues={damageFormValues(edited)}
            validate={validateDamageForm}
            saving={change.saving}
            onSubmit={(values) => void update(edited, values)}
            onCancel={() => open(CLOSED)}
          />
        </PanelSection>
      ) : null}

      <ErrorAlert message={change.error} />

      {marks.length === 0 ? (
        <p className="text-sm text-ink-muted">Sin daños marcados.</p>
      ) : (
        <DataTable headers={editable ? [...HEADERS, 'Acciones'] : HEADERS}>
          {marks.map((mark, index) => (
            <tr key={mark.id} className={TABLE_ROW}>
              <td className={TABLE_CELL}>{index + 1}</td>
              <td className={TABLE_CELL}>{viewLabel(mark.view)}</td>
              <td className={TABLE_CELL}>{damageTypeLabel(mark.damage_type)}</td>
              <td className={TABLE_TEXT_CELL}>{textOrDash(mark.note)}</td>
              {editable ? (
                <td className={TABLE_ACTIONS_CELL}>
                  <div className={ROW_ACTIONS}>
                    <button
                      type="button"
                      aria-label={`Editar marca ${index + 1}`}
                      disabled={change.busyId === mark.id}
                      onClick={() => open({ kind: 'edit', markId: mark.id })}
                      className={ROW_BUTTON}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      aria-label={`Quitar marca ${index + 1}`}
                      disabled={change.busyId === mark.id}
                      onClick={() => void remove(mark)}
                      className={ROW_BUTTON}
                    >
                      Quitar
                    </button>
                  </div>
                </td>
              ) : null}
            </tr>
          ))}
        </DataTable>
      )}
    </section>
  )
}
