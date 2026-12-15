import { type FormEvent, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import redCar from '../../assets/red-car.jpg'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { BUTTON_PRIMARY, DISPLAY } from '../../shared/ui/styles.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { TextField } from '../../shared/ui/TextField.tsx'
import { ApiStatusBadge } from '../health/ApiStatusBadge.tsx'
import { LoginRibbon } from './LoginRibbon.tsx'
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
    <main className="grid min-h-screen grid-rows-[auto_1fr] lg:grid-cols-[3fr_2fr] lg:grid-rows-1">
      <header className="relative flex h-80 flex-col justify-between overflow-hidden p-6 sm:h-96 sm:p-8 lg:h-auto lg:p-12">
        <img
          src={redCar}
          alt=""
          className="absolute inset-0 size-full object-cover object-[50%_45%] lg:object-[50%_60%]"
        />
        <div className="absolute inset-0 bg-linear-to-t from-canvas/90 via-canvas/25 to-canvas/60" />
        <LoginRibbon />
        <h1 className={`${DISPLAY} relative text-2xl sm:text-3xl`}>Autoservicio Express</h1>
        <div className="relative flex max-w-xl flex-col gap-3 pb-20 lg:pb-0">
          <p
            className={`${DISPLAY} text-3xl leading-[1.05] whitespace-nowrap sm:text-5xl lg:text-[2.75rem] xl:text-[3.5rem]`}
          >
            Del ingreso
            <br />a la entrega
          </p>
          <p className="max-w-sm sm:text-lg">Sistema de órdenes de servicio del taller.</p>
        </div>
      </header>
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-8">
          <form
            noValidate
            onSubmit={(event) => void submit(event)}
            aria-labelledby="login-title"
            className="flex flex-col gap-5"
          >
            <h2 id="login-title" className={`${DISPLAY} mb-2 text-2xl sm:text-3xl`}>
              Iniciar sesión
            </h2>
            <TextField
              label="Correo"
              type="email"
              value={email}
              onChange={setEmail}
              autoComplete="username"
            />
            <TextField
              label="Contraseña"
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
            />
            <ErrorAlert message={error} />
            <button
              type="submit"
              disabled={sending}
              className={`${BUTTON_PRIMARY} mx-1.5 mt-2 min-h-12 text-base`}
            >
              {sending ? 'Entrando…' : 'Entrar'}
            </button>
          </form>
          <ApiStatusBadge />
        </div>
      </div>
    </main>
  )
}
