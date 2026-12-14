import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { api, onSessionEnded } from '../../shared/api/client.ts'
import { type LoginOutcome, loginFailure } from './loginOutcome.ts'
import { type Session, SessionContext, type SessionState } from './sessionContext.ts'

const ANONYMOUS: SessionState = { status: 'anonymous' }

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' })

  useEffect(() => {
    let active = true
    void api
      .GET('/api/v1/auth/me')
      .then(({ data }): SessionState => (data ? { status: 'authenticated', user: data } : ANONYMOUS))
      .catch(() => ANONYMOUS)
      .then((next) => {
        if (active) setState(next)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => onSessionEnded(() => setState(ANONYMOUS)), [])

  const login = useCallback(async (email: string, password: string): Promise<LoginOutcome> => {
    try {
      const { data, response } = await api.POST('/api/v1/auth/login', { body: { email, password } })
      if (!data) return loginFailure(response.status)
      setState({ status: 'authenticated', user: data })
      return 'ok'
    } catch {
      return 'unavailable'
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.POST('/api/v1/auth/logout')
    } catch {
      // The screen leaves the session even when the server cannot be reached.
    }
    setState(ANONYMOUS)
  }, [])

  const session = useMemo<Session>(() => ({ ...state, login, logout }), [state, login, logout])

  return <SessionContext value={session}>{children}</SessionContext>
}
