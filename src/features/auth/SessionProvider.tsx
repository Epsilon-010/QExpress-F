import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { api, isTemporaryFailure, onSessionEnded } from '../../shared/api/client.ts'
import { problemMessage } from '../../shared/api/problemMessage.ts'
import type { User } from '../../shared/api/types.ts'
import { type LoginOutcome, loginFailure } from './loginOutcome.ts'
import { type Session, SessionContext, type SessionState } from './sessionContext.ts'
import { forgetEveryNewOrderDraft } from '../orders/newOrderDraft.ts'

const ANONYMOUS: SessionState = { status: 'anonymous' }

/** Asks the server who is signed in. */
async function readSession(): Promise<SessionState> {
  try {
    const { data, error, response } = await api.GET('/api/v1/auth/me')
    if (data) return { status: 'authenticated', user: data }
    return isTemporaryFailure(response.status)
      ? { status: 'unavailable', message: problemMessage(error) }
      : ANONYMOUS
  } catch {
    return ANONYMOUS
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' })

  useEffect(() => {
    let active = true
    void readSession().then((next) => {
      if (active) setState(next)
    })
    return () => {
      active = false
    }
  }, [])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    void readSession().then(setState)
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

  const logout = useCallback(async (): Promise<boolean> => {
    try {
      const { response } = await api.POST('/api/v1/auth/logout')
      // A 401 means the server holds no session for this browser, so there is nothing left to close.
      // Any other failure leaves the cookies valid: the screen must not pretend the session ended.
      if (!response.ok && response.status !== 401) return false
    } catch {
      return false
    }
    forgetEveryNewOrderDraft()
    setState(ANONYMOUS)
    return true
  }, [])

  const updateUser = useCallback((user: User) => {
    setState((current) => (current.status === 'authenticated' ? { status: 'authenticated', user } : current))
  }, [])

  const session = useMemo<Session>(
    () => ({ ...state, retry, login, logout, updateUser }),
    [state, retry, login, logout, updateUser],
  )

  return <SessionContext value={session}>{children}</SessionContext>
}
