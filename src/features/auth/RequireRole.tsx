import type { ReactNode } from 'react'
import type { Role } from '../../shared/api/types.ts'
import { NoPermissionPage } from './NoPermissionPage.tsx'
import { useCurrentUser } from './useCurrentUser.ts'

/**
 * Shows its children only to users with the `allow` role; everyone else sees the no-permission page.
 * This only decides what the screen offers: the backend enforces the permission on every request.
 */
export function RequireRole({ allow, children }: { allow: Role; children: ReactNode }) {
  const user = useCurrentUser()
  return user.role === allow ? children : <NoPermissionPage />
}
