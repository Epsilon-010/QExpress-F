import { Link } from 'react-router'
import { LINK, PAGE_TITLE } from '../../shared/ui/styles.ts'

export function NoPermissionPage() {
  return (
    <section className="flex flex-col items-start gap-3">
      <h1 className={PAGE_TITLE}>Sin permiso</h1>
      <p className="text-ink-muted">No tienes permiso para ver esta página.</p>
      <Link to="/" className={LINK}>
        Volver al inicio
      </Link>
    </section>
  )
}
