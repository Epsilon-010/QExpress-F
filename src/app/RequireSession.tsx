import { Navigate, useLocation } from 'react-router'
import { returnState } from '../features/auth/returnPath.ts'
import { useSession } from '../features/auth/useSession.ts'
import { ErrorAlert } from '../shared/ui/DataTable.tsx'
import { LoadingScreen } from '../shared/ui/LoadingScreen.tsx'
import { BUTTON_PRIMARY } from '../shared/ui/styles.ts'
import { AppLayout } from './AppLayout.tsx'

/**
 * Renders the app layout for a signed-in user; anonymous visitors go to the login page. When the server
 * cannot tell for now, it shows why and lets the person ask again.
 */
export function RequireSession() {
  const session = useSession()
  const location = useLocation()

  if (session.status === 'loading') return <LoadingScreen />
  if (session.status === 'unavailable') {
    return (
      <main className="mx-auto flex max-w-sm flex-col items-start gap-4 p-6">
        <ErrorAlert message={session.message} />
        <button type="button" onClick={session.retry} className={BUTTON_PRIMARY}>
          Reintentar
        </button>
      </main>
    )
  }
  if (session.status === 'anonymous') {
    return <Navigate to="/login" replace state={returnState(location.pathname + location.search)} />
  }
  return <AppLayout user={session.user} onLogout={session.logout} />
}
