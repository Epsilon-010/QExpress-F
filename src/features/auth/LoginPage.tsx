import { type FormEvent, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { BUTTON_PRIMARY, ERROR_TEXT } from '../../shared/ui/styles.ts'
import { TextField } from '../../shared/ui/TextField.tsx'
import { ApiStatusBadge } from '../health/ApiStatusBadge.tsx'
import { LOGIN_ERROR_MESSAGES } from './loginOutcome.ts'
import { returnPathFrom } from './returnPath.ts'
import { useSession } from './useSession.ts'

const MISSING_FIELDS_MESSAGE = 'Escribe tu correo y tu contraseña'

export function LoginPage() {
  const session = useSession()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  if (session.status === 'loading') return <LoadingScreen />
  if (session.status === 'authenticated') return <Navigate to={returnPathFrom(location.state)} replace />

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (email.trim() === '' || password === '') {
      setError(MISSING_FIELDS_MESSAGE)
      return
    }
    setError(null)
    setSending(true)
    const outcome = await session.login(email.trim(), password)
    setSending(false)
    if (outcome !== 'ok') setError(LOGIN_ERROR_MESSAGES[outcome])
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight">QExpress</h1>
        <p className="text-ink-muted">Sistema de órdenes de servicio del taller.</p>
      </header>
      <form
        noValidate
        onSubmit={(event) => void submit(event)}
        aria-labelledby="login-title"
        className="flex flex-col gap-4 rounded border border-line bg-surface p-6"
      >
        <h2 id="login-title" className="text-lg font-semibold">
          Iniciar sesión
        </h2>
        <TextField label="Correo" type="email" value={email} onChange={setEmail} autoComplete="username" />
        <TextField
          label="Contraseña"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />
        {error ? (
          <p role="alert" className={ERROR_TEXT}>
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={sending} className={BUTTON_PRIMARY}>
          {sending ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      <ApiStatusBadge />
    </main>
  )
}
