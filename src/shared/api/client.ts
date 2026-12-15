import createClient from 'openapi-fetch'
import type { paths } from './schema.d.ts'

const REFRESH_PATH = '/api/v1/auth/refresh' satisfies keyof paths

/** A 401 from these routes is their own answer, never a reason to refresh the session. */
const NO_REFRESH_PATHS: ReadonlySet<string> = new Set([
  '/api/v1/auth/login',
  REFRESH_PATH,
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

/** The server could not answer for now (too many requests, or busy or failing): it says nothing about the session. */
export function isTemporaryFailure(status: number): boolean {
  return status === 429 || status >= 500
}

let refreshInFlight: Promise<Response | null> | null = null

/**
 * A refresh token works exactly once, so two refresh calls at the same time would log the user out.
 * Every caller that arrives while a refresh is running shares its promise, so its body is only read
 * from a copy. Resolves to null when the server cannot be reached.
 */
function refreshSession(): Promise<Response | null> {
  const request = new Request(new URL(REFRESH_PATH, window.location.origin), {
    method: 'POST',
    credentials: 'same-origin',
  })
  refreshInFlight ??= globalThis
    .fetch(request)
    .catch(() => null)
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

  const refreshed = await refreshSession()
  if (refreshed?.ok) return globalThis.fetch(retry)
  // The session may still be good: the caller gets the reason and can try again.
  if (refreshed && isTemporaryFailure(refreshed.status)) return refreshed.clone()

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
