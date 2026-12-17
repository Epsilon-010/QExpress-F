import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { AuditEntry } from '../../shared/api/types.ts'
import { pickOption } from '../../test/controls.ts'
import { json, pageOf as listPage, problem, stubApi } from '../../test/fakeApi.ts'
import { admin1, antennaConcept, order1, staff1, worker1 } from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'
import { formatMoment } from '../orders/orderLabels.ts'

const LOG = 'GET /api/v1/audit-log'
const USERS = 'GET /api/v1/users'
const ORDER = `GET /api/v1/orders/${order1.id}`
const FIRST = { limit: '25' }

const workerRenamed: AuditEntry = {
  id: 'fffffff1-ffff-4fff-8fff-fffffffffff1',
  created_at: '2026-12-14T18:00:00Z',
  user_id: staff1.id,
  user_name: staff1.name,
  action: 'update',
  entity_type: 'worker',
  entity_id: worker1.id,
  order_id: null,
  folio_number: null,
  changes: {
    name: { before: 'Worker 0', after: 'Worker 1' },
    phone: { before: null, after: '5551234567' },
  },
}

const orderMoved: AuditEntry = {
  ...workerRenamed,
  id: 'fffffff2-ffff-4fff-8fff-fffffffffff2',
  user_id: admin1.id,
  user_name: admin1.name,
  action: 'status_change',
  entity_type: 'service_order',
  entity_id: order1.id,
  order_id: order1.id,
  folio_number: 12,
  changes: { status: { before: 'received', after: 'finished' } },
}

const pageOf =
  (total: number, ...items: AuditEntry[]) =>
  () =>
    json(200, {
      items,
      total,
      next_cursor: total > items.length ? (items.at(-1)?.id ?? null) : null,
      names: { [worker1.id]: worker1.name },
    })

const routes = { ...sessionOf(admin1), [USERS]: () => listPage([admin1, staff1]) }

const cellsOf = (name: RegExp) =>
  within(screen.getByRole('row', { name }))
    .getAllByRole('cell')
    .map((cell) => cell.textContent)

describe('audit log', () => {
  it('shows an admin who changed what and when, from the navigation', async () => {
    const { queriesTo } = stubApi({ ...routes, [LOG]: pageOf(2, orderMoved, workerRenamed) })

    const { user } = renderApp('/')
    await user.click(await screen.findByRole('link', { name: 'Bitácora' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Bitácora' })).toBeInTheDocument()
    await screen.findByRole('table')
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Fecha',
      'Usuario',
      'Acción',
      'Registro',
      'Orden',
      'Cambios',
    ])
    expect(cellsOf(/G-12/)).toEqual([
      formatMoment(orderMoved.created_at),
      'Admin 1',
      'Cambio de estado',
      'Orden',
      'G-12',
      'Estado: Recibido → Terminado',
    ])
    expect(cellsOf(/Worker 1/).slice(1, 5)).toEqual(['Staff 1', 'Modificación', 'Trabajador: Worker 1', '—'])
    const changes = within(screen.getByRole('row', { name: /Worker 1/ })).getAllByRole('listitem')
    expect(changes.map((change) => change.textContent)).toEqual([
      'Nombre: Worker 0 → Worker 1',
      'Teléfono: — → 5551234567',
    ])
    expect(screen.getByRole('link', { name: 'G-12' })).toHaveAttribute('href', `/orders/${order1.id}`)
    expect(screen.getByText('Mostrando 1–2 de 2')).toBeInTheDocument()
    expect(queriesTo(LOG)).toEqual([FIRST])
  })

  it('filters by user, action and kind of record from the first page', async () => {
    const { queriesTo } = stubApi({ ...routes, [LOG]: pageOf(60, workerRenamed) })
    const { user } = renderApp('/audit')
    await screen.findByRole('table')

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await pickOption(user, screen.getByLabelText('Usuario'), 'Staff 1')
    await pickOption(user, screen.getByLabelText('Acción'), 'Cancelación')
    await pickOption(user, screen.getByLabelText('Registro'), 'Pago')
    await pickOption(user, screen.getByLabelText('Usuario'), 'Todos')

    const byStaff = { ...FIRST, user_id: staff1.id }
    expect(queriesTo(LOG)).toEqual([
      FIRST,
      { limit: '25', cursor: workerRenamed.id },
      byStaff,
      { ...byStaff, action: 'cancel' },
      { ...byStaff, action: 'cancel', entity_type: 'payment' },
      { ...FIRST, action: 'cancel', entity_type: 'payment' },
    ])
  })

  it('opens the changes of one order from its page and goes back to the whole log', async () => {
    const { queriesTo } = stubApi({
      ...routes,
      [LOG]: pageOf(60, orderMoved),
      [ORDER]: () => json(200, order1),
      'GET /api/v1/inventory-concepts': () => json(200, { items: [antennaConcept], total: 1 }),
    })
    const { user } = renderApp(`/orders/${order1.id}`)

    await user.click(await screen.findByRole('link', { name: 'Ver bitácora de la orden' }))
    expect(await screen.findByText('Solo los cambios de una orden.')).toBeInTheDocument()
    await screen.findByRole('table')
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await user.click(screen.getByRole('link', { name: 'Ver toda la bitácora' }))
    await screen.findByRole('table')

    expect(screen.queryByText('Solo los cambios de una orden.')).not.toBeInTheDocument()
    expect(queriesTo(LOG)).toEqual([
      { ...FIRST, order_id: order1.id },
      { limit: '25', cursor: orderMoved.id, order_id: order1.id },
      FIRST,
    ])
  })

  it('offers nothing of the log to staff', async () => {
    const { callsTo } = stubApi({
      ...sessionOf(staff1),
      [ORDER]: () => json(200, order1),
      'GET /api/v1/inventory-concepts': () => json(200, { items: [antennaConcept], total: 1 }),
    })
    renderApp(`/orders/${order1.id}`)

    expect(await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /bitácora/i })).not.toBeInTheDocument()
    expect(callsTo(LOG)).toEqual([])
  })

  it('refuses the screen to staff who type its address', async () => {
    const { callsTo } = stubApi(sessionOf(staff1))

    renderApp('/audit')

    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument()
    expect(callsTo(LOG)).toEqual([])
  })

  it('says when there are no changes to show', async () => {
    stubApi({ ...routes, [LOG]: pageOf(0) })

    renderApp('/audit')

    expect(await screen.findByText('No hay cambios para mostrar.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows the reason when the log cannot be read', async () => {
    stubApi({ ...routes, [LOG]: () => problem(403, 'You do not have permission to do this') })

    renderApp('/audit')

    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permiso para hacer esto')
  })

  it('still shows the log when the users of the filter cannot be read', async () => {
    stubApi({
      ...routes,
      [LOG]: pageOf(1, workerRenamed),
      [USERS]: () => problem(403, 'You do not have permission to do this'),
    })

    renderApp('/audit')

    expect(await screen.findByRole('table')).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permiso para hacer esto')
  })
})
