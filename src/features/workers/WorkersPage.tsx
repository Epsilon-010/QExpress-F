import { useId, useState } from 'react'
import { api } from '../../shared/api/client.ts'
import type { Worker, WorkerUpdate } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { DataTable, ErrorAlert, TABLE_CELL, TABLE_ROW } from '../../shared/ui/DataTable.tsx'
import { changedText, filledText, textOrDash } from '../../shared/ui/fieldRules.ts'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, FIELD_LABEL, INPUT, PAGE_TITLE } from '../../shared/ui/styles.ts'
import { TextForm } from '../../shared/ui/TextForm.tsx'
import {
  EMPTY_WORKER_FORM,
  WORKER_FIELDS,
  type WorkerFormValues,
  validateWorkerForm,
  workerFormValues,
} from './workerFormRules.ts'

type Filter = 'active' | 'inactive' | 'all'

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'all', label: 'Todos' },
]

type Panel = { kind: 'closed' } | { kind: 'create' } | { kind: 'edit'; worker: Worker }

const CLOSED: Panel = { kind: 'closed' }
const HEADERS = ['Nombre', 'Teléfono', 'Especialidad', 'Activo', 'Acciones']

export function WorkersPage() {
  const [filter, setFilter] = useState<Filter>('active')
  const [panel, setPanel] = useState<Panel>(CLOSED)
  const filterId = useId()
  const change = useChange()
  const list = useLoaded(filter, () =>
    api.GET('/api/v1/workers', {
      params: { query: filter === 'all' ? {} : { active: filter === 'active' } },
    }),
  )
  const workers = list.state?.data

  function open(next: Panel) {
    change.clearError()
    setPanel(next)
  }

  async function create(values: WorkerFormValues) {
    const { name, ...optional } = values
    const body = { name, ...filledText(optional), is_active: true }
    if (!(await change.send(() => api.POST('/api/v1/workers', { body })))) return
    setPanel(CLOSED)
    list.reload()
  }

  async function update(worker: Worker, values: WorkerFormValues) {
    const body = changedText(worker, values)
    if (Object.keys(body).length > 0 && !(await patch(worker, body))) return
    setPanel(CLOSED)
  }

  /** Sends a change of one worker and, when it is accepted, reloads the list. */
  async function patch(worker: Worker, body: WorkerUpdate): Promise<boolean> {
    const accepted = await change.send(
      () => api.PATCH('/api/v1/workers/{worker_id}', { params: { path: { worker_id: worker.id } }, body }),
      worker.id,
    )
    if (accepted) list.reload()
    return accepted
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className={PAGE_TITLE}>Trabajadores</h1>
        {panel.kind === 'closed' ? (
          <button type="button" onClick={() => open({ kind: 'create' })} className={BUTTON_PRIMARY}>
            Nuevo trabajador
          </button>
        ) : null}
      </div>

      {panel.kind === 'create' ? (
        <PanelSection title="Nuevo trabajador">
          <TextForm
            fields={WORKER_FIELDS}
            initialValues={EMPTY_WORKER_FORM}
            validate={validateWorkerForm}
            saving={change.saving}
            onSubmit={(values) => void create(values)}
            onCancel={() => open(CLOSED)}
          />
        </PanelSection>
      ) : null}

      {panel.kind === 'edit' ? (
        <PanelSection key={panel.worker.id} title="Editar trabajador">
          <TextForm
            fields={WORKER_FIELDS}
            initialValues={workerFormValues(panel.worker)}
            validate={validateWorkerForm}
            saving={change.saving}
            onSubmit={(values) => void update(panel.worker, values)}
            onCancel={() => open(CLOSED)}
          />
        </PanelSection>
      ) : null}

      <ErrorAlert message={change.error} />

      <div className="flex items-center gap-2">
        <label htmlFor={filterId} className={FIELD_LABEL}>
          Mostrar
        </label>
        <select
          id={filterId}
          value={filter}
          onChange={(event) => {
            const next = FILTERS.find((option) => option.value === event.target.value)
            if (next) setFilter(next.value)
          }}
          className={INPUT}
        >
          {FILTERS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {list.state === null ? <LoadingScreen /> : null}
      <ErrorAlert message={list.state?.error} />
      {workers?.length === 0 ? <p className="text-ink-muted">No hay trabajadores para mostrar.</p> : null}
      {workers?.length ? (
        <DataTable headers={HEADERS}>
          {workers.map((worker) => (
            <tr key={worker.id} className={TABLE_ROW}>
              <td className={TABLE_CELL}>{worker.name}</td>
              <td className={TABLE_CELL}>{textOrDash(worker.phone)}</td>
              <td className={TABLE_CELL}>{textOrDash(worker.specialty)}</td>
              <td className={TABLE_CELL}>{worker.is_active ? 'Sí' : 'No'}</td>
              <td className={TABLE_CELL}>
                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-label={`Editar ${worker.name}`}
                    disabled={change.busyId === worker.id}
                    onClick={() => open({ kind: 'edit', worker })}
                    className={BUTTON_SECONDARY}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    aria-label={`${worker.is_active ? 'Desactivar' : 'Reactivar'} ${worker.name}`}
                    disabled={change.busyId === worker.id}
                    onClick={() => void patch(worker, { is_active: !worker.is_active })}
                    className={BUTTON_SECONDARY}
                  >
                    {worker.is_active ? 'Desactivar' : 'Reactivar'}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : null}
    </section>
  )
}
