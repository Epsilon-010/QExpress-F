const HOME = '/'
const LOGIN = '/login'

/** Router state the session guard attaches when it sends a visitor to the login page. */
export function returnState(path: string): { from: string } {
  return { from: path }
}

/**
 * Where to go after logging in: the page saved by the session guard, or the home page.
 * Only paths inside the app are accepted.
 */
export function returnPathFrom(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('from' in state)) return HOME
  const { from } = state
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//')) return HOME
  return from === LOGIN ? HOME : from
}
