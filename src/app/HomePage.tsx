import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import { useCurrentUser } from '../features/auth/useCurrentUser.ts'
import { Dashboard } from '../features/dashboard/Dashboard.tsx'
import { BUTTON_PRIMARY, PAGE_TITLE } from '../shared/ui/styles.ts'

export function HomePage() {
  const user = useCurrentUser()

  return (
    <div className="flex flex-col gap-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className={PAGE_TITLE}>Inicio</h1>
          <p className="text-ink-muted">Te damos la bienvenida, {user.name}.</p>
        </div>
        <Link to="/orders/new" className={`${BUTTON_PRIMARY} gap-2`}>
          <Plus aria-hidden="true" className="size-4" />
          Recibir un vehículo
        </Link>
      </div>
      <Dashboard />
    </div>
  )
}
