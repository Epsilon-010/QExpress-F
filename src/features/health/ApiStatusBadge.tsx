import { type ApiStatus, useApiStatus } from './useApiStatus.ts'

const LABELS: Record<ApiStatus, string> = {
  checking: 'Comprobando servidor…',
  online: 'Servidor conectado',
  offline: 'Servidor sin conexión',
}

const TONES: Record<ApiStatus, string> = {
  checking: 'text-ink-muted',
  online: 'text-ok',
  offline: 'text-danger',
}

export function ApiStatusBadge() {
  const status = useApiStatus()

  return <output className={`block text-sm font-medium ${TONES[status]}`}>{LABELS[status]}</output>
}
