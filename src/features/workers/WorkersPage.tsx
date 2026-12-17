import { Plus, Wrench } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../shared/api/client.ts'
import type { Worker, WorkerUpdate } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import {
  DataTable,
  ErrorAlert,
  ROW_ACTIONS,
  TABLE_ACTIONS_CELL,
  TABLE_CELL,
  TABLE_ROW,
} from '../../shared/ui/DataTable.tsx'
import { Initials } from '../../shared/ui/NameTag.tsx'
import { ActivePill } from '../../shared/ui/Pill.tsx'
import { changedText, filledText, textOrDash } from '../../shared/ui/fieldRules.ts'
import { Pager } from '../../shared/ui/ListControls.tsx'
import { FIRST_PLACE, placeParams } from '../../shared/ui/listQuery.ts'
import { EmptyState } from '../../shared/ui/EmptyState.tsx'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { PageHeader } from '../../shared/ui/PageHeader.tsx'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import { SelectField } from '../../shared/ui/SelectField.tsx'
import { BUTTON_PRIMARY, ROW_BUTTON, TOOLBAR } from '../../shared/ui/styles.ts'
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
  const [place, setPlace] = useState(FIRST_PLACE)
  const [panel, setPanel] = useState<Panel>(CLOSED)
  const change = useChange()
  const list = useLoaded(`${place.join()} ${filter}`, () =>
    api.GET('/api/v1/workers', {
      params: {
        query: { ...placeParams(place), ...(filter === 'all' ? {} : { active: filter === 'active' }) },
      },
    }),
  )
  const page = list.state?.data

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
      <PageHeader
        title="Trabajadores"
        description="Los mecánicos a quienes se asignan los trabajos. No entran al sistema."
        action={
          panel.kind === 'closed' ? (
            <button type="button" onClick={() => open({ kind: 'create' })} className={BUTTON_PRIMARY}>
              <Plus aria-hidden="true" className="size-4" />
              Nuevo trabajador
            </button>
          ) : null
        }
      />

      {panel.kind === 'create' ? (
        <PanelSection title="Nuevo trabajador" Icon={Wrench}>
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

      <div className={TOOLBAR}>
        <SelectField
          label="Mostrar"
          value={filter}
          onChange={(value) => {
            const next = FILTERS.find((option) => option.value === value)
            if (!next) return
            setFilter(next.value)
            setPlace(FIRST_PLACE)
          }}
          options={FILTERS}
        />
      </div>

      {list.state === null ? <LoadingScreen /> : null}
      <ErrorAlert message={list.state?.error} />
      {page?.items.length === 0 ? (
        <EmptyState Icon={Wrench}>No hay trabajadores para mostrar.</EmptyState>
      ) : null}
      {page?.items.length ? (
        <DataTable headers={HEADERS}>
          {page.items.map((worker) => (
            <tr key={worker.id} className={TABLE_ROW}>
              <td className={TABLE_CELL}>
                <span className="flex items-center gap-3">
                  <Initials name={worker.name} />
                  {worker.name}
                </span>
              </td>
              <td className={TABLE_CELL}>{textOrDash(worker.phone)}</td>
              <td className={TABLE_CELL}>{textOrDash(worker.specialty)}</td>
              <td className={TABLE_CELL}>
                <ActivePill active={worker.is_active} />
              </td>
              <td className={TABLE_ACTIONS_CELL}>
                <div className={ROW_ACTIONS}>
                  <button
                    type="button"
                    aria-label={`Editar ${worker.name}`}
                    disabled={change.busyId === worker.id}
                    onClick={() => open({ kind: 'edit', worker })}
                    className={ROW_BUTTON}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    aria-label={`${worker.is_active ? 'Desactivar' : 'Reactivar'} ${worker.name}`}
                    disabled={change.busyId === worker.id}
                    onClick={() => void patch(worker, { is_active: !worker.is_active })}
                    className={ROW_BUTTON}
                  >
                    {worker.is_active ? 'Desactivar' : 'Reactivar'}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : null}
      {page ? <Pager place={place} page={page} outdated={list.outdated} onChange={setPlace} /> : null}
    </section>
  )
}
