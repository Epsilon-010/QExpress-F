import createClient from 'openapi-fetch'
import type { paths } from './schema.d.ts'

/**
 * The only HTTP client of the app. Session cookies are httpOnly, so this code never sees a token.
 * `fetch` is looked up on every call so tests can replace it.
 */
export const api = createClient<paths>({
  baseUrl: window.location.origin,
  credentials: 'same-origin',
  fetch: (request) => globalThis.fetch(request),
})
