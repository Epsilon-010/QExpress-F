import {
  CarFront,
  ClipboardList,
  History,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  Search,
  UserCog,
  Users,
  Wrench,
} from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { roleLabel } from '../features/auth/roleLabels.ts'
import type { User } from '../shared/api/types.ts'
import { ErrorAlert } from '../shared/ui/DataTable.tsx'
import { BUTTON_SECONDARY } from '../shared/ui/styles.ts'

interface AppLayoutProps {
  user: User
  /** Resolves to whether the session ended. */
  onLogout: () => Promise<boolean>
}

const LOGOUT_ERROR_MESSAGE = 'No se pudo cerrar la sesión. Intenta de nuevo.'

/** The screens every signed-in user can open, in the order of the navigation. */
const SCREENS: readonly { path: string; label: string; Icon: LucideIcon }[] = [
  { path: '/', label: 'Inicio', Icon: LayoutDashboard },
  { path: '/orders', label: 'Órdenes', Icon: ClipboardList },
  { path: '/customers', label: 'Clientes', Icon: Users },
  { path: '/vehicles', label: 'Vehículos', Icon: CarFront },
  { path: '/workers', label: 'Trabajadores', Icon: Wrench },
]

/** The screens only an admin can open, after the others. */
const ADMIN_SCREENS: typeof SCREENS = [
  { path: '/users', label: 'Usuarios', Icon: UserCog },
  { path: '/audit', label: 'Bitácora', Icon: History },
]

const NAV_LINK =
  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap text-ink-muted transition-colors hover:bg-raised hover:text-ink aria-[current=page]:bg-accent aria-[current=page]:text-accent-ink'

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
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] print:block!">
      {/* The menu and the top bar are one header, but each takes its own place in the grid. */}
      <header className="contents print:hidden">
        <div className="on-dark flex flex-col gap-3 px-4 py-4 lg:sticky lg:top-0 lg:row-span-2 lg:h-screen lg:gap-6 lg:overflow-y-auto lg:px-3 lg:py-5">
          <div className="flex items-center gap-3 lg:px-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-ink">
              <CarFront aria-hidden="true" className="size-5" />
            </span>
            <p className="leading-tight font-semibold">Autoservicio Express</p>
          </div>
          <nav aria-label="Principal" className="-mx-1 flex gap-1 overflow-x-auto p-1 lg:mx-0 lg:flex-col">
            {(user.role === 'admin' ? [...SCREENS, ...ADMIN_SCREENS] : SCREENS).map(
              ({ path, label, Icon }) => (
                <NavLink key={path} to={path} end={path === '/'} className={NAV_LINK}>
                  <Icon aria-hidden="true" className="size-4.5 shrink-0" />
                  {label}
                </NavLink>
              ),
            )}
          </nav>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line bg-surface px-4 py-3 lg:px-8">
          <OrderSearch />
          <div className="ml-auto flex items-center gap-3">
            <ErrorAlert message={logoutFailed ? LOGOUT_ERROR_MESSAGE : null} />
            <div className="text-right text-sm leading-tight">
              <p className="font-medium">{user.name}</p>
              <p className="text-ink-muted">{roleLabel(user.role)}</p>
            </div>
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void logout()}
              className={BUTTON_SECONDARY}
            >
              <LogOut aria-hidden="true" className="size-4" />
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl px-4 py-6 lg:px-8 print:max-w-none print:p-0">
        <Outlet context={user} />
      </main>
    </div>
  )
}

/** Looks for an order from any screen; the list of orders shows what it finds. */
function OrderSearch() {
  const navigate = useNavigate()
  const [text, setText] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const q = text.trim()
    if (q === '') return
    setText('')
    void navigate(`/orders?${new URLSearchParams({ q }).toString()}`)
  }

  return (
    <search className="w-full max-w-sm">
      <form onSubmit={submit} className="relative">
        <Search aria-hidden="true" className="absolute top-3 left-4 size-4 text-ink-muted" />
        <input
          type="search"
          aria-label="Buscar una orden"
          placeholder="Folio, cliente o placas"
          maxLength={100}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="min-h-10 w-full rounded-full bg-ink/6 pr-4 pl-10 text-sm placeholder:text-ink-muted"
        />
      </form>
    </search>
  )
}
