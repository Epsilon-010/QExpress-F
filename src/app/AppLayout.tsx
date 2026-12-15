import { useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { roleLabel } from '../features/auth/roleLabels.ts'
import type { User } from '../shared/api/types.ts'
import { ErrorAlert } from '../shared/ui/DataTable.tsx'
import { BUTTON_SECONDARY, LINK } from '../shared/ui/styles.ts'

interface AppLayoutProps {
  user: User
  /** Resolves to whether the session ended. */
  onLogout: () => Promise<boolean>
}

const LOGOUT_ERROR_MESSAGE = 'No se pudo cerrar la sesión. Intenta de nuevo.'

/** The screens every signed-in user can open, in the order of the navigation. */
const SCREENS: readonly { path: string; label: string }[] = [
  { path: '/', label: 'Inicio' },
  { path: '/orders', label: 'Órdenes' },
  { path: '/customers', label: 'Clientes' },
  { path: '/vehicles', label: 'Vehículos' },
  { path: '/workers', label: 'Trabajadores' },
]

/** The screens only an admin can open, after the others. */
const ADMIN_SCREENS: typeof SCREENS = [
  { path: '/users', label: 'Usuarios' },
  { path: '/audit', label: 'Bitácora' },
]

export function AppLayout({ user, onLogout }: AppLayoutProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const [logoutFailed, setLogoutFailed] = useState(false)

  const [loggingOut, setLoggingOut] = useState(false)

  async function logout() {
    const openPage = `${location.pathname}${location.search}`
    setLogoutFailed(false)
    setLoggingOut(true)
    // Leave the current page first, so the next person to log in starts at the home page.
    await navigate('/', { replace: true })
    const ended = await onLogout()
    setLoggingOut(false)
    if (!ended) {
      setLogoutFailed(true)
      // The session is still open: go back to where the user was.
      await navigate(openPage, { replace: true })
    }
  }

  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-surface px-6 py-3 print:hidden">
        <p className="text-lg font-semibold tracking-tight">QExpress</p>
        <nav aria-label="Principal" className="flex flex-wrap gap-4">
          {(user.role === 'admin' ? [...SCREENS, ...ADMIN_SCREENS] : SCREENS).map((screen) => (
            <Link key={screen.path} to={screen.path} className={LINK}>
              {screen.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <ErrorAlert message={logoutFailed ? LOGOUT_ERROR_MESSAGE : null} />
          <p className="text-sm">
            <span className="font-medium">{user.name}</span>{' '}
            <span className="text-ink-muted">{roleLabel(user.role)}</span>
          </p>
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void logout()}
            className={BUTTON_SECONDARY}
          >
            Cerrar sesión
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-6 print:max-w-none print:p-0">
        <Outlet context={user} />
      </main>
    </div>
  )
}
