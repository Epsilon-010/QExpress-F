import { createContext } from 'react'
import type { User } from '../../shared/api/types.ts'
import type { LoginOutcome } from './loginOutcome.ts'

export type SessionState =
  { status: 'loading' } | { status: 'anonymous' } | { status: 'authenticated'; user: User }

export type Session = SessionState & {
  login: (email: string, password: string) => Promise<LoginOutcome>
  logout: () => Promise<void>
}

export const SessionContext = createContext<Session | null>(null)
