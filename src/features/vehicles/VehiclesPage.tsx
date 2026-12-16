import { CarFront } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../shared/api/client.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { DataTable, ErrorAlert, TABLE_CELL, TABLE_ROW } from '../../shared/ui/DataTable.tsx'
import { Plates } from '../../shared/ui/Plates.tsx'
import { textOrDash } from '../../shared/ui/fieldRules.ts'
import { Pager, SearchBox } from '../../shared/ui/ListControls.tsx'
import { FIRST_PAGE, pageParams } from '../../shared/ui/listQuery.ts'
import { EmptyState } from '../../shared/ui/EmptyState.tsx'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { PageHeader } from '../../shared/ui/PageHeader.tsx'
import { LINK, TOOLBAR } from '../../shared/ui/styles.ts'

const HEADERS = ['Marca', 'Modelo', 'Placas', 'N.º de serie', 'Cliente']

/** Every vehicle of the workshop. A vehicle is added and edited from the page of its owner. */
export function VehiclesPage() {
  const [query, setQuery] = useState(FIRST_PAGE)
  const list = useLoaded(`${query.offset} ${query.q}`, () =>
    api.GET('/api/v1/vehicles', { params: { query: pageParams(query) } }),
  )
  const page = list.state?.data

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Vehículos"
        description="Para agregar o editar un vehículo, abre la página de su cliente."
      />

      <div className={TOOLBAR}>
        <SearchBox
          label="Buscar por placas, número de serie, marca o modelo"
          onSearch={(q) => setQuery({ q, offset: 0 })}
        />
      </div>

      {list.state === null ? <LoadingScreen /> : null}
      <ErrorAlert message={list.state?.error} />
      {page?.items.length === 0 ? (
        <EmptyState Icon={CarFront}>No hay vehículos para mostrar.</EmptyState>
      ) : null}
      {page?.items.length ? (
        <DataTable headers={HEADERS}>
          {page.items.map((vehicle) => (
            <tr key={vehicle.id} className={TABLE_ROW}>
              <td className={TABLE_CELL}>{vehicle.brand}</td>
              <td className={TABLE_CELL}>{vehicle.model}</td>
              <td className={TABLE_CELL}>
                <Plates value={vehicle.plates} />
              </td>
              <td className={TABLE_CELL}>{textOrDash(vehicle.vin)}</td>
              <td className={TABLE_CELL}>
                <Link
                  to={`/customers/${vehicle.customer_id}`}
                  aria-label={`Ver cliente de ${vehicle.brand} ${vehicle.model}`}
                  className={LINK}
                >
                  Ver cliente
                </Link>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : null}
      {page ? (
        <Pager
          offset={query.offset}
          shown={page.items.length}
          total={page.total}
          onChange={(offset) => setQuery({ q: query.q, offset })}
        />
      ) : null}
    </section>
  )
}
