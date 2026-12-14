import { Link } from 'react-router'
import { LINK, PAGE_TITLE } from '../shared/ui/styles.ts'

export function NotFoundPage() {
  return (
    <section className="flex flex-col items-start gap-3">
      <h1 className={PAGE_TITLE}>Página no encontrada</h1>
      <p className="text-ink-muted">La dirección que abriste no existe.</p>
      <Link to="/" className={LINK}>
        Volver al inicio
      </Link>
    </section>
  )
}
