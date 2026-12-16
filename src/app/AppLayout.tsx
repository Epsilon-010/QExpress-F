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
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { roleLabel } from '../features/auth/roleLabels.ts'
import type { User } from '../shared/api/types.ts'
import { ErrorAlert } from '../shared/ui/DataTable.tsx'
import { Initials } from '../shared/ui/NameTag.tsx'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, ICON_TILE } from '../shared/ui/styles.ts'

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
  'group flex items-center gap-3 rounded-xl p-1.5 pr-4 text-sm font-medium whitespace-nowrap text-ink-muted transition-colors hover:text-ink aria-[current=page]:bg-raised aria-[current=page]:text-ink'
const NAV_ICON = `${ICON_TILE} size-8 transition-colors group-aria-[current=page]:bg-accent group-aria-[current=page]:text-accent-ink`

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
    <div className="min-h-screen bg-shell lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] print:block! print:bg-transparent">
      {/* The menu and the top bar are one header, but each takes its own place in the grid. */}
      <header className="contents print:hidden">
        <div className="on-dark flex flex-col gap-3 px-4 pt-4 pb-2 lg:sticky lg:top-0 lg:row-span-2 lg:h-screen lg:gap-7 lg:overflow-y-auto lg:px-4 lg:py-5">
          <div className="flex items-center gap-3 lg:px-1">
            <span className={`${ICON_TILE} size-10 bg-accent text-accent-ink`}>
              <CarFront aria-hidden="true" className="size-5.5" />
            </span>
            <p className="leading-tight font-semibold">Autoservicio Express</p>
          </div>
          <nav
            aria-label="Principal"
            className="-mx-1 flex shrink-0 gap-1 overflow-x-auto p-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:p-0"
          >
            {(user.role === 'admin' ? [...SCREENS, ...ADMIN_SCREENS] : SCREENS).map(
              ({ path, label, Icon }) => (
                <NavLink key={path} to={path} end={path === '/'} className={NAV_LINK}>
                  <span className={NAV_ICON}>
                    <Icon aria-hidden="true" className="size-4.5" />
                  </span>
                  {label}
                </NavLink>
              ),
            )}
          </nav>
          <div className="mt-auto hidden flex-col gap-3 rounded-2xl bg-surface p-4 text-sm lg:flex">
            <p className="font-semibold">¿Llegó un vehículo?</p>
            <p className="text-ink-muted">
              Registra al cliente, su vehículo y la orden en una sola pantalla.
            </p>
            <Link to="/orders/new" className={BUTTON_PRIMARY}>
              Empezar orden
            </Link>
          </div>
        </div>
        <div className="on-dark flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 lg:pr-6 lg:pl-2">
          <OrderSearch />
          <div className="ml-auto flex items-center gap-3">
            <ErrorAlert message={logoutFailed ? LOGOUT_ERROR_MESSAGE : null} />
            <Initials name={user.name} />
            <div className="text-sm leading-tight">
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
      <main className="min-h-[calc(100vh-5rem)] min-w-0 rounded-t-3xl bg-canvas lg:mr-3 lg:mb-3 lg:rounded-3xl print:m-0 print:min-h-0 print:rounded-none print:bg-transparent">
        <div className="mx-auto w-full max-w-[90rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:max-w-none print:p-0">
          <Outlet context={user} />
        </div>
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
    <search className="w-full max-w-md">
      <form onSubmit={submit} className="relative">
        <Search aria-hidden="true" className="absolute top-3.5 left-4 size-4 text-ink-muted" />
        <input
          type="search"
          aria-label="Buscar una orden"
          placeholder="Folio, cliente o placas"
          maxLength={100}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="min-h-11 w-full rounded-full bg-surface pr-4 pl-11 text-sm placeholder:text-ink-muted"
        />
      </form>
    </search>
  )
}
