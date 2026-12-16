import {
  CarFront,
  ClipboardList,
  Ellipsis,
  History,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  Search,
  UserCog,
  Users,
  Wrench,
} from 'lucide-react'
import { type FormEvent, useRef, useState } from 'react'
import { Link, matchPath, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { roleLabel } from '../features/auth/roleLabels.ts'
import type { User } from '../shared/api/types.ts'
import { ErrorAlert } from '../shared/ui/DataTable.tsx'
import { Initials } from '../shared/ui/NameTag.tsx'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, ICON_TILE } from '../shared/ui/styles.ts'
import { useDismiss } from '../shared/ui/useDismiss.ts'

interface AppLayoutProps {
  user: User
  /** Resolves to whether the session ended. */
  onLogout: () => Promise<boolean>
}

const LOGOUT_ERROR_MESSAGE = 'No se pudo cerrar la sesión. Intenta de nuevo.'

interface Screen {
  path: string
  label: string
  Icon: LucideIcon
}

/** The screens every signed-in user can open, in the order of the navigation. */
const SCREENS: readonly Screen[] = [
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

/** How many places the bar at the bottom of a phone has. */
const BAR_PLACES = 5

/** A place of the bar: the icon over its name. From `lg` on it is a line of the side menu. */
const BAR_PLACE = 'max-lg:flex-col max-lg:gap-1 max-lg:px-0 max-lg:py-1.5 max-lg:text-[0.6875rem]'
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
      <header className="on-dark flex items-center gap-3 px-4 py-3 lg:contents print:hidden">
        <div className="lg:on-dark lg:sticky lg:top-0 lg:row-span-2 lg:flex lg:h-screen lg:flex-col lg:gap-7 lg:overflow-y-auto lg:px-4 lg:py-5">
          <div className="flex items-center gap-3 lg:px-1">
            <span className={`${ICON_TILE} size-10 bg-accent text-accent-ink`}>
              <CarFront aria-hidden="true" className="size-5.5" />
            </span>
            <p className="leading-tight font-semibold max-md:sr-only">Autoservicio Express</p>
          </div>
          <MainMenu screens={user.role === 'admin' ? [...SCREENS, ...ADMIN_SCREENS] : SCREENS} />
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
        <div className="lg:on-dark flex min-w-0 flex-1 items-center gap-3 lg:gap-6 lg:py-3 lg:pr-6 lg:pl-2">
          <OrderSearch />
          <div className="ml-auto flex items-center gap-3">
            <span className="max-sm:hidden">
              <Initials name={user.name} />
            </span>
            <div className="text-sm leading-tight max-sm:hidden">
              <p className="font-medium">{user.name}</p>
              <p className="text-ink-muted">{roleLabel(user.role)}</p>
            </div>
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void logout()}
              className={`${BUTTON_SECONDARY} max-sm:size-11 max-sm:px-0`}
            >
              <LogOut aria-hidden="true" className="size-4" />
              <span className="max-sm:sr-only">Cerrar sesión</span>
            </button>
          </div>
        </div>
      </header>
      <main className="min-h-[calc(100vh-5rem)] min-w-0 rounded-t-3xl bg-canvas lg:mr-3 lg:mb-3 lg:rounded-3xl print:m-0 print:min-h-0 print:rounded-none print:bg-transparent">
        <div className="mx-auto w-full max-w-[90rem] px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:py-8 print:max-w-none print:p-0">
          <ErrorAlert message={logoutFailed ? LOGOUT_ERROR_MESSAGE : null} />
          <Outlet context={user} />
        </div>
      </main>
    </div>
  )
}

/** The side menu. On a phone it is a bar at the bottom, where the screens that do not fit wait under "Más". */
function MainMenu({ screens }: { screens: readonly Screen[] }) {
  const { pathname } = useLocation()
  const area = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  useDismiss(area, open, close)
  const inBar = screens.length > BAR_PLACES ? BAR_PLACES - 1 : BAR_PLACES
  const rest = screens.slice(inBar)
  const restIsOpen = rest.some(({ path }) => matchPath({ path, end: false }, pathname))

  return (
    <nav
      ref={area}
      aria-label="Principal"
      className="flex gap-1 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:border-t max-lg:border-line max-lg:bg-canvas max-lg:px-2 max-lg:py-1 lg:shrink-0 lg:flex-col"
    >
      {screens.slice(0, inBar).map((shown) => (
        <MenuLink key={shown.path} screen={shown} onOpen={close} place={`${BAR_PLACE} max-lg:flex-1`} />
      ))}
      {rest.length > 0 ? (
        <>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="more-screens"
            onClick={() => setOpen(!open)}
            className={`${NAV_LINK} ${BAR_PLACE} flex-1 cursor-pointer aria-expanded:text-ink lg:hidden`}
          >
            <span className={`${NAV_ICON} ${restIsOpen ? 'bg-accent text-accent-ink' : ''}`}>
              <Ellipsis aria-hidden="true" className="size-4.5" />
            </span>
            Más
          </button>
          <div
            id="more-screens"
            className={`${open ? 'max-lg:grid' : 'max-lg:hidden'} gap-1 max-lg:absolute max-lg:inset-x-0 max-lg:bottom-full max-lg:rounded-t-2xl max-lg:border-t max-lg:border-line max-lg:bg-canvas max-lg:p-3 lg:contents`}
          >
            {rest.map((shown) => (
              <MenuLink key={shown.path} screen={shown} onOpen={close} place="max-lg:min-h-12" />
            ))}
          </div>
        </>
      ) : null}
    </nav>
  )
}

interface MenuLinkProps {
  screen: Screen
  onOpen: () => void
  /** The classes of where the link is. */
  place: string
}

function MenuLink({ screen: { path, label, Icon }, onOpen, place }: MenuLinkProps) {
  return (
    <NavLink to={path} end={path === '/'} onClick={onOpen} className={`${NAV_LINK} ${place}`}>
      <span className={NAV_ICON}>
        <Icon aria-hidden="true" className="size-4.5" />
      </span>
      {label}
    </NavLink>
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
    <search className="w-full min-w-0 max-w-md">
      <form onSubmit={submit} className="relative">
        <Search aria-hidden="true" className="absolute top-3.5 left-4 size-4 text-ink-muted" />
        <input
          type="search"
          aria-label="Buscar una orden"
          placeholder="Folio, cliente o placas"
          maxLength={100}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="min-h-11 w-full rounded-full bg-surface pr-4 pl-11 placeholder:text-ink-muted lg:text-sm"
        />
      </form>
    </search>
  )
}
