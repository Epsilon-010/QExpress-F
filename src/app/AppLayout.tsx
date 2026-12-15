import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { roleLabel } from '../features/auth/roleLabels.ts'
import type { User } from '../shared/api/types.ts'
import { ErrorAlert } from '../shared/ui/DataTable.tsx'
import { BUTTON_SECONDARY, DISPLAY } from '../shared/ui/styles.ts'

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

const NAV_LINK =
  'rounded-full px-3.5 py-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink aria-[current=page]:bg-accent aria-[current=page]:text-accent-ink'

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
      <header className="bg-linear-to-r from-wine to-canvas print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
          <p className={`${DISPLAY} text-xl`}>Autoservicio Express</p>
          <nav
            aria-label="Principal"
            className="order-last flex w-full flex-wrap gap-1 xl:order-none xl:w-auto"
          >
            {(user.role === 'admin' ? [...SCREENS, ...ADMIN_SCREENS] : SCREENS).map((screen) => (
              <NavLink key={screen.path} to={screen.path} end={screen.path === '/'} className={NAV_LINK}>
                {screen.label}
              </NavLink>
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
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 print:max-w-none print:p-0">
        <Outlet context={user} />
      </main>
    </div>
  )
}
