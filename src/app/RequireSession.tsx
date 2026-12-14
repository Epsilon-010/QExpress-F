import { Navigate, useLocation } from 'react-router'
import { returnState } from '../features/auth/returnPath.ts'
import { useSession } from '../features/auth/useSession.ts'
import { LoadingScreen } from '../shared/ui/LoadingScreen.tsx'
import { AppLayout } from './AppLayout.tsx'

/** Renders the app layout for a signed-in user; anonymous visitors go to the login page. */
export function RequireSession() {
  const session = useSession()
  const location = useLocation()

  if (session.status === 'loading') return <LoadingScreen />
  if (session.status === 'anonymous') {
    return <Navigate to="/login" replace state={returnState(location.pathname + location.search)} />
  }
  return <AppLayout user={session.user} onLogout={session.logout} />
}
