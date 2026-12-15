import { describe, expect, it } from 'vitest'
import type { AuditEntry } from '../../shared/api/types.ts'
import { formatMoment } from '../orders/orderLabels.ts'
import { formatCents } from '../orders/workItemRules.ts'
import { changeLines, entityLabel } from './auditRules.ts'

const WORKER = '44444444-4444-4444-8444-444444444444'
const CONCEPT = 'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
const MOMENT = '2026-12-14T16:00:00+00:00'
const names = { [WORKER]: 'Worker 1', [CONCEPT]: 'Antena' }

type Change = AuditEntry['changes'][string]

const lines = (
  entity_type: string,
  changes: Record<string, Change>,
  action: AuditEntry['action'] = 'update',
) => changeLines({ entity_type, action, changes }, names).map((line) => line.text)

describe('the changes of an audit entry', () => {
  it('shows the old and the new value of an update', () => {
    expect(lines('worker', { name: { before: 'Worker 1', after: 'Worker 2' } })).toEqual([
      'Nombre: Worker 1 → Worker 2',
    ])
  })

  it('shows only the new value of a created record and only the old one of a removed record', () => {
    expect(lines('worker', { name: { before: null, after: 'Worker 1' } }, 'create')).toEqual([
      'Nombre: Worker 1',
    ])
    expect(lines('user', { name: { before: 'Guest 1', after: null } }, 'delete')).toEqual(['Nombre: Guest 1'])
  })

  it('shows a dash for a value that was or became empty', () => {
    expect(lines('worker', { phone: { before: null, after: '5551234567' } })).toEqual([
      'Teléfono: — → 5551234567',
    ])
    expect(lines('worker', { phone: { before: '5551234567', after: null } })).toEqual([
      'Teléfono: 5551234567 → —',
    ])
  })

  it('never shows anything of a password', () => {
    const password = { password: { before: '***', after: '***' } }

    expect(lines('user', password)).toEqual(['Contraseña: no se muestra'])
    expect(lines('user', password, 'create')).toEqual(['Contraseña: no se muestra'])
  })

  it.each<[entity: string, field: string, value: Change['after'], text: string]>([
    ['user', 'role', 'staff', 'Rol: Personal'],
    ['user', 'is_active', true, 'Activo: Sí'],
    ['worker', 'is_active', false, 'Activo: No'],
    ['service_order', 'status', 'in_progress', 'Estado: En reparación'],
    ['service_order', 'payment_method', 'card', 'Forma de pago: Tarjeta'],
    ['service_order', 'folio_number', 12, 'Folio: G-12'],
    ['service_order', 'received_at', MOMENT, `Ingreso: ${formatMoment(MOMENT)}`],
    [
      'service_order',
      'tracking_token_created_at',
      MOMENT,
      `Enlace del cliente generado: ${formatMoment(MOMENT)}`,
    ],
    ['service_order', 'odometer_km', 0, 'Kilometraje: 0'],
    ['order_work_item', 'status', 'in_progress', 'Estado: En proceso'],
    ['order_work_item', 'kind', 'outsourced', 'Tipo: Otro taller'],
    ['order_work_item', 'unit_price_cents', 125050, `Precio unitario: ${formatCents(125050)}`],
    ['order_work_item', 'worker_id', WORKER, 'Trabajador: Worker 1'],
    ['order_damage_mark', 'view', 'left', 'Vista: Lado izquierdo'],
    ['order_damage_mark', 'damage_type', 'dent', 'Tipo de daño: Golpe'],
    ['order_damage_mark', 'x', 0.256, 'Posición horizontal: 26 %'],
    ['order_notification', 'channel', 'call', 'Medio: Llamada'],
    ['order_notification', 'cancelled_at', MOMENT, `Fecha de la cancelación: ${formatMoment(MOMENT)}`],
    ['order_notification', 'cancel_reason', 'Wrong phone', 'Motivo de la cancelación: Wrong phone'],
    ['payment', 'method', 'cash', 'Forma de pago: Efectivo'],
    ['payment', 'amount_cents', 100, `Monto: ${formatCents(100)}`],
    ['order_inventory', `${CONCEPT}.present`, true, 'Antena: Sí'],
    ['order_inventory', `${CONCEPT}.note`, 'Bent', 'Antena (nota): Bent'],
  ])('reads %s %s %s as "%s"', (entity, field, value, text) => {
    expect(lines(entity, { [field]: { before: null, after: value } }, 'create')).toEqual([text])
  })

  it('shows what it does not know as it was stored', () => {
    const gone = '99999999-9999-4999-8999-999999999999'

    expect(lines('order_work_item', { worker_id: { before: null, after: gone } }, 'create')).toEqual([
      `Trabajador: ${gone}`,
    ])
    expect(lines('service_order', { status: { before: null, after: 'lost' } }, 'create')).toEqual([
      'Estado: lost',
    ])
    expect(lines('rocket', { fuel: { before: 1, after: 2 } })).toEqual(['fuel: 1 → 2'])
    expect(lines('order_inventory', { [`${gone}.present`]: { before: true, after: false } })).toEqual([
      `${gone}: Sí → No`,
    ])
    expect(entityLabel('rocket')).toBe('rocket')
  })

  it('tells apart two fields that read the same', () => {
    const twin = 'aaaaaaa9-aaaa-4aaa-8aaa-aaaaaaaaaaa9'
    const present = { before: null, after: true }
    const changes = { [`${CONCEPT}.present`]: present, [`${twin}.present`]: present }

    expect(
      changeLines(
        { entity_type: 'order_inventory', action: 'create', changes },
        { ...names, [twin]: 'Antena' },
      ),
    ).toEqual([
      { field: `${CONCEPT}.present`, text: 'Antena: Sí' },
      { field: `${twin}.present`, text: 'Antena: Sí' },
    ])
  })

  it('lists the fields in the order of the form, not in the order they arrive', () => {
    const changes = {
      rfc: { before: null, after: 'XAXX010101000' },
      unknown: { before: null, after: 'x' },
      phone: { before: null, after: '5551234567' },
      name: { before: null, after: 'Customer 1' },
    }

    expect(lines('customer', changes, 'create')).toEqual([
      'Nombre: Customer 1',
      'Teléfono: 5551234567',
      'RFC: XAXX010101000',
      'unknown: x',
    ])
  })
})
