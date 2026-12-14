import { ApiStatusBadge } from './features/health/ApiStatusBadge.tsx'

export default function App() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-start justify-center gap-3 p-6">
      <h1 className="text-3xl font-semibold tracking-tight">QExpress</h1>
      <p className="text-ink-muted">Sistema de órdenes de servicio del taller.</p>
      <ApiStatusBadge />
    </main>
  )
}
