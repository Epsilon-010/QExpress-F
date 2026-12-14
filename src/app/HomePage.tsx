import { useCurrentUser } from '../features/auth/useCurrentUser.ts'
import { PAGE_TITLE } from '../shared/ui/styles.ts'

export function HomePage() {
  const user = useCurrentUser()

  return (
    <section className="flex flex-col gap-3">
      <h1 className={PAGE_TITLE}>Inicio</h1>
      <p>Te damos la bienvenida, {user.name}.</p>
      <p className="text-ink-muted">Sistema de órdenes de servicio del taller.</p>
    </section>
  )
}
