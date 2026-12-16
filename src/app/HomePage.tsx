import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useCurrentUser } from '../features/auth/useCurrentUser.ts'
import { Dashboard } from '../features/dashboard/Dashboard.tsx'
import { PageHeader } from '../shared/ui/PageHeader.tsx'
import { BUTTON_PRIMARY } from '../shared/ui/styles.ts'

const TODAY = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })

export function HomePage() {
  const user = useCurrentUser()
  const [today] = useState(() => TODAY.format(new Date()))

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Inicio"
        description={`Hola, ${user.name}. Así va el taller hoy, ${today}.`}
        action={
          <Link to="/orders/new" className={BUTTON_PRIMARY}>
            <Plus aria-hidden="true" className="size-4" />
            Recibir un vehículo
          </Link>
        }
      />
      <Dashboard />
    </div>
  )
}
