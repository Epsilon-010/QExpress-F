import type {
  Customer,
  DamageMark,
  InventoryConcept,
  Notice,
  Order,
  Payment,
  TrackedOrder,
  TrackingLink,
  User,
  Vehicle,
  Worker,
  WorkItem,
} from '../shared/api/types.ts'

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

export const antennaConcept: InventoryConcept = {
  id: 'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  section: 'exterior',
  subsection: null,
  name: 'Antena',
  value_type: 'yes_no',
  position: 1,
}

export const matsConcept: InventoryConcept = {
  id: 'aaaaaaa2-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
  section: 'interior',
  subsection: 'mats',
  name: 'Tapetes de hule',
  value_type: 'yes_no',
  position: 2,
}

export const otherConcept: InventoryConcept = {
  id: 'aaaaaaa3-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
  section: 'accessory',
  subsection: null,
  name: 'Otras',
  value_type: 'text',
  position: 3,
}

export const batteryConcept: InventoryConcept = {
  id: 'aaaaaaa4-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
  section: 'accessory',
  subsection: 'mechanical',
  name: 'Batería (MCA)',
  value_type: 'yes_no',
  position: 4,
}

export const damageMark1: DamageMark = {
  id: 'bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
  view: 'left',
  x: 0.25,
  y: 0.5,
  damage_type: 'dent',
  note: 'Front door',
  created_at: '2026-12-14T16:10:00Z',
}

export const damageMark2: DamageMark = {
  id: 'bbbbbbb2-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
  view: 'rear',
  x: 0.8,
  y: 0.1,
  damage_type: 'scratch',
  note: null,
  created_at: '2026-12-14T16:11:00Z',
}

export const workItem1: WorkItem = {
  id: 'ccccccc1-cccc-4ccc-8ccc-ccccccccccc1',
  kind: 'labor',
  description: 'Change brake pads',
  quantity: 1,
  unit_price_cents: 125050,
  total_cents: 125050,
  status: 'pending',
  worker_id: worker1.id,
  worker_name: worker1.name,
  position: 1,
  cancel_reason: null,
  created_at: '2026-12-14T16:20:00Z',
}

export const workItem2: WorkItem = {
  id: 'ccccccc2-cccc-4ccc-8ccc-ccccccccccc2',
  kind: 'part',
  description: 'Brake pads',
  quantity: 2,
  unit_price_cents: 45000,
  total_cents: 90000,
  status: 'in_progress',
  worker_id: null,
  worker_name: null,
  position: 2,
  cancel_reason: null,
  created_at: '2026-12-14T16:21:00Z',
}

export const notification1: Notice = {
  id: 'ddddddd1-dddd-4ddd-8ddd-ddddddddddd1',
  channel: 'call',
  phone: '555 444 5566',
  notified_at: '2026-12-15T17:00:00Z',
  notified_by: staff1.id,
  notified_by_name: staff1.name,
  cancelled_at: null,
  cancel_reason: null,
}

export const payment1: Payment = {
  id: 'eeeeeee1-eeee-4eee-8eee-eeeeeeeeeee1',
  method: 'cash',
  amount_cents: 100000,
  paid_at: '2026-12-15T18:00:00Z',
  received_by: staff1.id,
  received_by_name: staff1.name,
  cancelled_at: null,
  cancel_reason: null,
}

export const payment2: Payment = {
  id: 'eeeeeee2-eeee-4eee-8eee-eeeeeeeeeee2',
  method: 'card',
  amount_cents: 50050,
  paid_at: '2026-12-15T18:30:00Z',
  received_by: admin1.id,
  received_by_name: admin1.name,
  cancelled_at: '2026-12-15T18:40:00Z',
  cancel_reason: 'Wrong amount',
}

export const order1: Order = {
  id: '77777777-7777-4777-8777-777777777777',
  folio_number: 12,
  status: 'received',
  customer: {
    id: customer1.id,
    name: customer1.name,
    phone: customer1.phone,
    address: customer1.address,
    postal_code: customer1.postal_code,
    rfc: customer1.rfc,
  },
  vehicle: {
    id: vehicle1.id,
    brand: vehicle1.brand,
    model: vehicle1.model,
    type: vehicle1.type,
    color: vehicle1.color,
    plates: vehicle1.plates,
    vin: vehicle1.vin,
    engine_number: vehicle1.engine_number,
  },
  advisor_id: staff1.id,
  advisor_name: staff1.name,
  received_at: '2026-12-14T16:00:00Z',
  promised_at: '2026-12-16T18:00:00Z',
  delivered_at: null,
  odometer_km: 45200,
  fuel_level: '1/2',
  tower: 'T1',
  color_tag: 'Red',
  notify_phone: '555 444 5566',
  notes: 'Check brakes',
  payment_method: null,
  inventory: [{ concept_id: antennaConcept.id, present: true, note: 'Bent' }],
  damage_marks: [],
  work_items: [],
  totals: { parts_cents: 0, labor_cents: 0, outsourced_cents: 0, total_cents: 0 },
  status_history: [
    {
      id: '88888888-8888-4888-8888-888888888888',
      from_status: null,
      to_status: 'received',
      changed_at: '2026-12-14T16:00:00Z',
      changed_by: staff1.id,
      changed_by_name: staff1.name,
      note: null,
    },
  ],
  notifications: [],
  storage: { free_until: null, days_charged: 0, fee_cents: 0 },
  payments: [],
  balance: { work_cents: 0, storage_cents: 0, charged_cents: 0, paid_cents: 0, due_cents: 0 },
  tracking_link: null,
  created_at: '2026-12-14T16:00:05Z',
}

export const trackingLink1: TrackingLink = {
  url: 'https://example.com/t/token-1',
  message: 'Puedes ver el estado de tu vehículo en este enlace: https://example.com/t/token-1',
  created_at: '2026-12-14T17:00:00Z',
}

export const trackedOrder1: TrackedOrder = {
  folio_number: 12,
  status: 'in_progress',
  received_at: '2026-12-14T16:00:00Z',
  promised_at: '2026-12-16T18:00:00Z',
  delivered_at: null,
  vehicle: { brand: 'Nissan', model: 'Versa', color: 'Rojo', plates: 'ABC123' },
  work: [
    { description: 'Change brake pads', status: 'in_progress' },
    { description: 'Paint the door', status: 'cancelled' },
  ],
  damage: [
    { view: 'left', x: 0.25, y: 0.5, damage_type: 'dent' },
    { view: 'rear', x: 0.8, y: 0.1, damage_type: 'scratch' },
  ],
  timeline: [
    { status: 'received', changed_at: '2026-12-14T16:00:00Z' },
    { status: 'in_progress', changed_at: '2026-12-14T17:30:00Z' },
  ],
}
