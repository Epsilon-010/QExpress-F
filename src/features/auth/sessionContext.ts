import { createContext } from 'react'
import type { User } from '../../shared/api/types.ts'
import type { LoginOutcome } from './loginOutcome.ts'

export type SessionState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: User }
  /** The server could not say for now whether there is a session; `message` is the reason. */
  | { status: 'unavailable'; message: string }

export type Session = SessionState & {
  /** Asks again for the session after it was unavailable. */
  retry: () => void
  login: (email: string, password: string) => Promise<LoginOutcome>
  /** Resolves to whether the session ended; false means the server could not close it. */
  logout: () => Promise<boolean>
  /** Replaces the data of the signed-in user after it was edited. */
  updateUser: (user: User) => void
}

export const SessionContext = createContext<Session | null>(null)
