import type { Role } from '../../shared/api/types.ts'

export const ROLES: readonly Role[] = ['admin', 'staff']

const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrador',
  staff: 'Personal',
}

export function roleLabel(role: Role): string {
  return ROLE_LABELS[role]
}
