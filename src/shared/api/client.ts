import createClient from 'openapi-fetch'
import type { paths } from './schema.d.ts'

/** A 401 from these routes is their own answer, never a reason to refresh the session. */
const NO_REFRESH_PATHS: ReadonlySet<string> = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/refresh',
  '/api/v1/auth/logout',
])

const sessionEndedListeners = new Set<() => void>()

/** Registers a listener for "the session could not be refreshed"; returns the function that removes it. */
export function onSessionEnded(listener: () => void): () => void {
  sessionEndedListeners.add(listener)
  return () => {
    sessionEndedListeners.delete(listener)
  }
}

let refreshInFlight: Promise<boolean> | null = null

/**
 * A refresh token works exactly once, so two refresh calls at the same time would log the user out.
 * Every caller that arrives while a refresh is running shares its promise.
 */
function refreshSession(): Promise<boolean> {
  refreshInFlight ??= api
    .POST('/api/v1/auth/refresh')
    .then(
      ({ response }) => response.ok,
      () => false,
    )
    .finally(() => {
      refreshInFlight = null
    })
  return refreshInFlight
}

async function fetchWithSession(request: Request): Promise<Response> {
  // A request body can be read once, so the copy for the retry is taken before sending.
  const retry = request.clone()
  const response = await globalThis.fetch(request)
  if (response.status !== 401 || NO_REFRESH_PATHS.has(new URL(request.url).pathname)) return response

  if (await refreshSession()) return globalThis.fetch(retry)

  for (const listener of sessionEndedListeners) listener()
  return response
}

/**
 * The only HTTP client of the app. Session cookies are httpOnly, so this code never sees a token:
 * it only notices a 401, asks the server to refresh the cookies and repeats the request once.
 * `fetch` is looked up on every call so tests can replace it.
 */
export const api = createClient<paths>({
  baseUrl: window.location.origin,
  credentials: 'same-origin',
  fetch: fetchWithSession,
})
