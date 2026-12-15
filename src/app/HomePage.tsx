import { CarFront, ClipboardList, KeyRound, type LucideIcon, Users } from 'lucide-react'
import { Link } from 'react-router'
import redCar from '../assets/red-car.jpg'
import { useCurrentUser } from '../features/auth/useCurrentUser.ts'
import { PAGE_TITLE } from '../shared/ui/styles.ts'

/** What the staff does all day, with the screen where each task starts. */
const TASKS: readonly { path: string; label: string; Icon: LucideIcon }[] = [
  { path: '/orders/new', label: 'Recibir un vehículo', Icon: KeyRound },
  { path: '/orders', label: 'Ver las órdenes', Icon: ClipboardList },
  { path: '/customers', label: 'Buscar un cliente', Icon: Users },
  { path: '/vehicles', label: 'Buscar un vehículo', Icon: CarFront },
]

export function HomePage() {
  const user = useCurrentUser()

  return (
    <section className="flex flex-col gap-6">
      <div className="relative flex min-h-72 flex-col justify-end gap-2 overflow-hidden rounded-3xl bg-surface p-6 sm:p-8">
        <img
          src={redCar}
          alt=""
          className="absolute inset-y-0 right-0 h-full w-full object-cover object-[50%_47%] sm:w-3/5"
        />
        <div className="absolute inset-0 bg-linear-to-r from-wine via-wine/85 to-wine/30 sm:to-transparent sm:via-45% sm:via-wine" />
        <h1 className={`${PAGE_TITLE} relative`}>Inicio</h1>
        <p className="relative text-lg">Te damos la bienvenida, {user.name}.</p>
        <p className="relative">Sistema de órdenes de servicio del taller.</p>
      </div>
      <nav aria-label="Tareas frecuentes" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TASKS.map(({ path, label, Icon }) => (
          <Link
            key={path}
            to={path}
            className="flex items-center gap-4 rounded-2xl bg-linear-to-br from-raised to-surface p-5 text-lg font-semibold transition-colors first:from-accent first:to-wine hover:from-wine first:hover:from-accent-strong lg:flex-col lg:items-start lg:gap-8"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-canvas/45 text-ink">
              <Icon aria-hidden="true" className="size-6" />
            </span>
            {label}
          </Link>
        ))}
      </nav>
    </section>
  )
}
