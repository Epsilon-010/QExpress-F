import { CarFront, Plus } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../shared/api/client.ts'
import type { Vehicle } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import {
  DataTable,
  ErrorAlert,
  TABLE_ACTIONS_CELL,
  TABLE_CELL,
  TABLE_ROW,
} from '../../shared/ui/DataTable.tsx'
import { Plates } from '../../shared/ui/Plates.tsx'
import { changedText, filledText, textOrDash } from '../../shared/ui/fieldRules.ts'
import { EmptyState } from '../../shared/ui/EmptyState.tsx'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import { BUTTON_PRIMARY, ROW_BUTTON } from '../../shared/ui/styles.ts'
import { SectionCard } from '../../shared/ui/SectionCard.tsx'
import { TextForm } from '../../shared/ui/TextForm.tsx'
import {
  EMPTY_VEHICLE_FORM,
  VEHICLE_FIELDS,
  type VehicleFormValues,
  validateVehicleForm,
  vehicleFormValues,
} from './vehicleFormRules.ts'

type Panel = { kind: 'closed' } | { kind: 'create' } | { kind: 'edit'; vehicle: Vehicle }

const CLOSED: Panel = { kind: 'closed' }
const HEADERS = ['Marca', 'Modelo', 'Tipo', 'Color', 'Placas', 'N.º de serie', 'N.º de motor', 'Acciones']
/** The most the backend returns in one page; the vehicles of one customer are shown without paging. */
const MAX_VEHICLES = 100

/** The vehicles of one customer, with the forms to add one and to edit each. */
export function CustomerVehicles({ customerId }: { customerId: string }) {
  const [panel, setPanel] = useState<Panel>(CLOSED)
  const change = useChange()
  const list = useLoaded(customerId, () =>
    api.GET('/api/v1/vehicles', {
      params: { query: { customer_id: customerId, limit: MAX_VEHICLES, offset: 0 } },
    }),
  )
  const vehicles = list.state?.data?.items

  function open(next: Panel) {
    change.clearError()
    setPanel(next)
  }

  async function create(values: VehicleFormValues) {
    const { brand, model, ...optional } = values
    const body = { customer_id: customerId, brand, model, ...filledText(optional) }
    if (!(await change.send(() => api.POST('/api/v1/vehicles', { body })))) return
    setPanel(CLOSED)
    list.reload()
  }

  async function update(vehicle: Vehicle, values: VehicleFormValues) {
    const body = changedText(vehicle, values)
    if (Object.keys(body).length > 0) {
      const accepted = await change.send(
        () =>
          api.PATCH('/api/v1/vehicles/{vehicle_id}', { params: { path: { vehicle_id: vehicle.id } }, body }),
        vehicle.id,
      )
      if (!accepted) return
      list.reload()
    }
    setPanel(CLOSED)
  }

  return (
    <SectionCard
      title="Vehículos"
      Icon={CarFront}
      action={
        panel.kind === 'closed' ? (
          <button type="button" onClick={() => open({ kind: 'create' })} className={BUTTON_PRIMARY}>
            <Plus aria-hidden="true" className="size-4" />
            Nuevo vehículo
          </button>
        ) : null
      }
    >
      {panel.kind === 'create' ? (
        <PanelSection title="Nuevo vehículo" Icon={CarFront}>
          <TextForm
            fields={VEHICLE_FIELDS}
            initialValues={EMPTY_VEHICLE_FORM}
            validate={validateVehicleForm}
            saving={change.saving}
            onSubmit={(values) => void create(values)}
            onCancel={() => open(CLOSED)}
          />
        </PanelSection>
      ) : null}

      {panel.kind === 'edit' ? (
        <PanelSection key={panel.vehicle.id} title="Editar vehículo">
          <TextForm
            fields={VEHICLE_FIELDS}
            initialValues={vehicleFormValues(panel.vehicle)}
            validate={validateVehicleForm}
            saving={change.saving}
            onSubmit={(values) => void update(panel.vehicle, values)}
            onCancel={() => open(CLOSED)}
          />
        </PanelSection>
      ) : null}

      <ErrorAlert message={change.error} />

      {list.state === null ? <LoadingScreen /> : null}
      <ErrorAlert message={list.state?.error} />
      {vehicles?.length === 0 ? (
        <EmptyState Icon={CarFront}>Este cliente no tiene vehículos registrados.</EmptyState>
      ) : null}
      {vehicles?.length ? (
        <DataTable headers={HEADERS}>
          {vehicles.map((vehicle) => (
            <tr key={vehicle.id} className={TABLE_ROW}>
              <td className={TABLE_CELL}>{vehicle.brand}</td>
              <td className={TABLE_CELL}>{vehicle.model}</td>
              <td className={TABLE_CELL}>{textOrDash(vehicle.type)}</td>
              <td className={TABLE_CELL}>{textOrDash(vehicle.color)}</td>
              <td className={TABLE_CELL}>
                <Plates value={vehicle.plates} />
              </td>
              <td className={TABLE_CELL}>{textOrDash(vehicle.vin)}</td>
              <td className={TABLE_CELL}>{textOrDash(vehicle.engine_number)}</td>
              <td className={TABLE_ACTIONS_CELL}>
                <button
                  type="button"
                  aria-label={`Editar ${vehicle.brand} ${vehicle.model}`}
                  disabled={change.busyId === vehicle.id}
                  onClick={() => open({ kind: 'edit', vehicle })}
                  className={ROW_BUTTON}
                >
                  Editar
                </button>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : null}
    </SectionCard>
  )
}
