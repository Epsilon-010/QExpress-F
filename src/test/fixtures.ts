import type { User } from '../shared/api/types.ts'

export const admin1: User = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Admin 1',
  email: 'admin1@example.com',
  role: 'admin',
  is_active: true,
  created_at: '2026-12-14T10:00:00Z',
}

export const staff1: User = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Staff 1',
  email: 'staff1@example.com',
  role: 'staff',
  is_active: true,
  created_at: '2026-12-14T11:00:00Z',
}
