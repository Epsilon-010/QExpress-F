import { Link, Outlet, useNavigate } from 'react-router'
import { roleLabel } from '../features/auth/roleLabels.ts'
import type { User } from '../shared/api/types.ts'
import { BUTTON_SECONDARY, LINK } from '../shared/ui/styles.ts'

interface AppLayoutProps {
  user: User
  onLogout: () => Promise<void>
}

export function AppLayout({ user, onLogout }: AppLayoutProps) {
  const navigate = useNavigate()

  async function logout() {
    // Leave the current page first, so the next person to log in starts at the home page.
    await navigate('/', { replace: true })
    await onLogout()
  }

  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-surface px-6 py-3">
        <p className="text-lg font-semibold tracking-tight">QExpress</p>
        <nav aria-label="Principal" className="flex gap-4">
          <Link to="/" className={LINK}>
            Inicio
          </Link>
          {user.role === 'admin' ? (
            <Link to="/users" className={LINK}>
              Usuarios
            </Link>
          ) : null}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <p className="text-sm">
            <span className="font-medium">{user.name}</span>{' '}
            <span className="text-ink-muted">{roleLabel(user.role)}</span>
          </p>
          <button type="button" onClick={() => void logout()} className={BUTTON_SECONDARY}>
            Cerrar sesión
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-6">
        <Outlet context={user} />
      </main>
    </div>
  )
}
