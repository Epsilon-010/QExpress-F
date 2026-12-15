import type { User } from '../shared/api/types.ts'
import { json, problem } from './fakeApi.ts'

/** Routes of a browser that already holds a valid session for `user`. */
export const sessionOf = (user: User) => ({
  'GET /api/v1/auth/me': () => json(200, user),
  // The home page reads the orders; a test about them puts its own route after this one.
  'GET /api/v1/orders': () => json(200, { items: [], total: 0 }),
})

/** Routes of a browser with no session: the startup check and its refresh are both rejected. */
export const noSession = {
  'GET /api/v1/auth/me': () => problem(401, 'Not authenticated'),
  'POST /api/v1/auth/refresh': () => problem(401, 'Session expired'),
  'GET /api/v1/health': () => json(200, { status: 'ok' }),
}
