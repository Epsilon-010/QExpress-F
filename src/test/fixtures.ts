import type { Customer, User, Vehicle, Worker } from '../shared/api/types.ts'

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

export const worker1: Worker = {
  id: '44444444-4444-4444-8444-444444444444',
  name: 'Worker 1',
  phone: '555 111 2233',
  specialty: 'Engines',
  is_active: true,
  created_at: '2026-12-14T12:00:00Z',
}

export const customer1: Customer = {
  id: '55555555-5555-4555-8555-555555555555',
  name: 'Customer 1',
  phone: '555 444 5566',
  address: 'Street 1',
  postal_code: '01000',
  rfc: 'XAXX010101000',
  created_at: '2026-12-14T13:00:00Z',
}

export const vehicle1: Vehicle = {
  id: '66666666-6666-4666-8666-666666666666',
  customer_id: customer1.id,
  brand: 'Brand 1',
  model: 'Model 1',
  type: 'Sedan',
  color: 'Gray',
  plates: 'ABC1234',
  vin: '1HGCM82633A004352',
  engine_number: 'ENG001',
  created_at: '2026-12-14T14:00:00Z',
}
