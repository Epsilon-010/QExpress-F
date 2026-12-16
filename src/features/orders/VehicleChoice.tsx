import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Vehicle } from '../../shared/api/types.ts'
import { Plates } from '../../shared/ui/Plates.tsx'

/** The choice that is not a registered vehicle: the one written in the form. */
export const NEW_VEHICLE = 'new'

interface VehicleChoiceProps {
  vehicles: readonly Vehicle[]
  /** The id of a vehicle, `NEW_VEHICLE` or null while none is chosen. */
  chosen: string | null
  onChoose: (choice: string) => void
}

/** The vehicles of a registered customer, and the way to add another one. */
export function VehicleChoice({ vehicles, chosen, onChoose }: VehicleChoiceProps) {
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <legend className="sr-only">Vehículo</legend>
      {vehicles.map((vehicle) => (
        <VehicleTile
          key={vehicle.id}
          label={`${vehicle.brand} ${vehicle.model} · ${vehicle.plates ?? 'sin placas'}`}
          checked={vehicle.id === chosen}
          onChoose={() => onChoose(vehicle.id)}
        >
          <span className="font-semibold">
            {vehicle.brand} {vehicle.model}
          </span>
          {vehicle.plates ? (
            <Plates value={vehicle.plates} />
          ) : (
            <span className="text-sm text-ink-muted">Sin placas</span>
          )}
        </VehicleTile>
      ))}
      <VehicleTile
        label="Otro vehículo"
        checked={chosen === NEW_VEHICLE}
        onChoose={() => onChoose(NEW_VEHICLE)}
      >
        <span className="flex items-center gap-2 font-semibold">
          <Plus aria-hidden="true" className="size-4" />
          Otro vehículo
        </span>
      </VehicleTile>
    </fieldset>
  )
}

interface VehicleTileProps {
  label: string
  checked: boolean
  onChoose: () => void
  children: ReactNode
}

function VehicleTile({ label, checked, onChoose, children }: VehicleTileProps) {
  return (
    <label className="relative flex cursor-pointer items-center gap-3 rounded-xl border-2 border-line p-4 transition-colors hover:border-field-line has-checked:border-accent has-checked:bg-accent/5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
      <input
        type="radio"
        name="vehicle"
        aria-label={label}
        checked={checked}
        onChange={onChoose}
        className="size-4.5 shrink-0"
      />
      <span className="flex min-w-0 flex-col items-start gap-1.5">{children}</span>
    </label>
  )
}
