import { useOutletContext } from 'react-router'
import type { User } from '../../shared/api/types.ts'

/** The signed-in user, for pages rendered inside the app layout (which provides it to its outlet). */
export function useCurrentUser(): User {
  return useOutletContext<User>()
}
