import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Order, WorkItem } from '../../shared/api/types.ts'
import { choiceIn, choicesIn, chosenIn } from '../../test/choices.ts'
import { optionsIn, pickOption } from '../../test/controls.ts'
import { inOrder, json, pageOf, problem, stubApi } from '../../test/fakeApi.ts'
import {
  antennaConcept,
  matsConcept,
  order1,
  otherConcept,
  staff1,
  worker1,
  workItem1,
  workItem2,
} from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'

const ORDER_PATH = `/api/v1/orders/${order1.id}`
const ORDER = `GET ${ORDER_PATH}`
const ADD = `POST ${ORDER_PATH}/work-items`
const UPDATE_1 = `PATCH ${ORDER_PATH}/work-items/${workItem1.id}`
const UPDATE_2 = `PATCH ${ORDER_PATH}/work-items/${workItem2.id}`
const STATUS_1 = `POST ${ORDER_PATH}/work-items/${workItem1.id}/status`
const STATUS_2 = `POST ${ORDER_PATH}/work-items/${workItem2.id}/status`
const WORKERS = 'GET /api/v1/workers'
const CATALOG = 'GET /api/v1/inventory-concepts'

const HEADERS = ['N.º', 'Tipo', 'Descripción', 'Cantidad', 'Precio unitario', 'Total', 'Estado', 'Trabajador']

const worked: Order = {
  ...order1,
  work_items: [workItem1, workItem2],
  totals: { parts_cents: 90000, labor_cents: 125050, outsourced_cents: 0, total_cents: 215050 },
}

const ROW_1 = [
  '1',
  'Mano de obra',
  'Change brake pads',
  '1',
  '$1,250.50',
  '$1,250.50',
  'Pendiente',
  'Worker 1',
]
const ROW_2 = ['2', 'Refacción', 'Brake pads', '2', '$450.00', '$900.00', 'En proceso', '—']

async function openOrder(order: Order, routes: Parameters<typeof stubApi>[0] = {}) {
  const api = stubApi({
    ...sessionOf(staff1),
    [ORDER]: () => json(200, order),
    [CATALOG]: () => json(200, { items: [antennaConcept, matsConcept, otherConcept], total: 3 }),
    [WORKERS]: () => pageOf([worker1]),
    ...routes,
  })
  const { user } = renderApp(`/orders/${order.id}`)
  await screen.findByRole('heading', { level: 1, name: `Orden G-${order.folio_number}` })
  await screen.findByRole('group', { name: 'Antena' })
  return { ...api, user }
}

const work = () => within(screen.getByRole('region', { name: 'Trabajo solicitado' }))

/** The rows of the table of work items, without the column of actions. */
const listedItems = () =>
  work()
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .slice(0, HEADERS.length)
        .map((cell) => cell.textContent),
    )

const totals = () =>
  within(work().getByRole('list', { name: 'Totales' }))
    .getAllByRole('listitem')
    .map((total) => total.textContent)

/** The names of the buttons on the row of an item; row 0 is the header. */
const actionsOf = (row: number) =>
  work()
    .getAllByRole('row')
    .slice(row, row + 1)
    .flatMap((found) => within(found).queryAllByRole('button'))
    .map((button) => button.getAttribute('aria-label'))

/** Opens the form of a new item and waits for the workers it offers. */
async function openNewItem(user: Awaited<ReturnType<typeof openOrder>>['user']) {
  await user.click(work().getByRole('button', { name: 'Agregar trabajo' }))
  await work().findByLabelText('Descripción')
}

async function openEdit(user: Awaited<ReturnType<typeof openOrder>>['user'], number: number) {
  await user.click(work().getByRole('button', { name: `Editar trabajo ${number}` }))
  await work().findByLabelText('Descripción')
}

const save = (user: Awaited<ReturnType<typeof openOrder>>['user']) =>
  user.click(work().getByRole('button', { name: 'Guardar' }))

const formClosed = () =>
  waitFor(() => expect(work().queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument())

describe('requested work of an order', () => {
  it('sits after the damage diagram and before the notice, and leaves the rest of the page as it was', async () => {
    const { callsTo } = await openOrder(worked)

    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Estado de la orden',
      'Enlace del cliente',
      'Datos de la orden',
      'Inventario del vehículo',
      'Daños del vehículo',
      'Trabajo solicitado',
      'Aviso al cliente',
      'Pagos',
      'Seguimiento',
    ])
    expect(screen.getByRole('button', { name: 'Editar recepción' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Sí', checked: true })).toBeInTheDocument()
    expect(screen.getByText('Sin daños marcados.')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Seguimiento' })).getAllByRole('listitem')).toHaveLength(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    // The workers are only asked for when a form needs them.
    expect(callsTo(WORKERS)).toHaveLength(0)
  })

  it('lists the items in their order with the totals the backend returned', async () => {
    await openOrder(worked)

    expect(
      work()
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual([...HEADERS, 'Acciones'])
    expect(listedItems()).toEqual([ROW_1, ROW_2])
    expect(totals()).toEqual(['Ref. $900.00', 'M.O. $1,250.50', 'T.O.T. $0.00', 'Total $2,150.50'])
  })

  it('shows the totals as they came, without adding the items itself', async () => {
    await openOrder({
      ...worked,
      totals: { parts_cents: 1, labor_cents: 2, outsourced_cents: 3, total_cents: 4 },
    })

    expect(totals()).toEqual(['Ref. $0.01', 'M.O. $0.02', 'T.O.T. $0.03', 'Total $0.04'])
  })

  it('says so when the order has no work items', async () => {
    await openOrder(order1)

    expect(work().getByText('Sin trabajos registrados.')).toBeInTheDocument()
    expect(work().queryByRole('table')).not.toBeInTheDocument()
    expect(totals()).toEqual(['Ref. $0.00', 'M.O. $0.00', 'T.O.T. $0.00', 'Total $0.00'])
    expect(work().getByRole('button', { name: 'Agregar trabajo' })).toBeInTheDocument()
  })

  it('adds an item with one unit and no worker by default, then shows the stored items', async () => {
    const { callsTo, queriesTo, user } = await openOrder(order1, {
      [ORDER]: inOrder(
        () => json(200, order1),
        () => json(200, { ...worked, work_items: [workItem1] }),
      ),
      [ADD]: () => json(201, workItem1),
    })

    await openNewItem(user)

    expect(queriesTo(WORKERS)).toEqual([{ limit: '100', active: 'true' }])
    expect(work().queryByRole('button', { name: 'Agregar trabajo' })).not.toBeInTheDocument()
    expect(choicesIn(work().getByLabelText('Tipo'))).toEqual(['Mano de obra', 'Refacción', 'Otro taller'])
    expect(chosenIn(work().getByLabelText('Tipo'))).toBe('Mano de obra')
    expect(work().getByLabelText('Cantidad')).toHaveValue('1')
    expect(await optionsIn(user, work().getByLabelText('Trabajador'))).toEqual(['Sin asignar', 'Worker 1'])
    expect(work().getByLabelText('Trabajador')).toHaveTextContent('Sin asignar')
    await user.type(work().getByLabelText('Descripción'), ' Change brake pads ')
    await user.type(work().getByLabelText('Precio unitario'), '1250.50')
    await save(user)

    await formClosed()
    expect(callsTo(ADD).map((call) => call.body)).toEqual([
      { kind: 'labor', description: 'Change brake pads', quantity: 1, unit_price_cents: 125050 },
    ])
    expect(callsTo(ORDER)).toHaveLength(2)
    expect(listedItems()).toEqual([ROW_1])
    expect(totals()).toEqual(['Ref. $900.00', 'M.O. $1,250.50', 'T.O.T. $0.00', 'Total $2,150.50'])
    expect(work().getByRole('button', { name: 'Agregar trabajo' })).toBeInTheDocument()
  })

  it('adds an item with its kind, quantity and worker', async () => {
    const { callsTo, user } = await openOrder(order1, { [ADD]: () => json(201, workItem2) })

    await openNewItem(user)
    await user.click(choiceIn(work().getByLabelText('Tipo'), 'Otro taller'))
    await user.type(work().getByLabelText('Descripción'), 'Alignment')
    await user.clear(work().getByLabelText('Cantidad'))
    await user.type(work().getByLabelText('Cantidad'), '3')
    await user.type(work().getByLabelText('Precio unitario'), '99.9')
    await pickOption(user, work().getByLabelText('Trabajador'), 'Worker 1')
    await save(user)

    await formClosed()
    expect(callsTo(ADD).map((call) => call.body)).toEqual([
      {
        kind: 'outsourced',
        description: 'Alignment',
        quantity: 3,
        unit_price_cents: 9990,
        worker_id: worker1.id,
      },
    ])
  })

  it.each([
    ['0', 0],
    ['19.99', 1999],
    ['1.15', 115],
    ['999999.99', 99_999_999],
  ])('sends the price "%s" as %i whole cents', async (typed, cents) => {
    const { callsTo, user } = await openOrder(order1, { [ADD]: () => json(201, workItem1) })

    await openNewItem(user)
    await user.type(work().getByLabelText('Descripción'), 'Labor')
    await user.type(work().getByLabelText('Precio unitario'), typed)
    await save(user)

    await formClosed()
    expect(callsTo(ADD).map((call) => call.body)).toEqual([
      { kind: 'labor', description: 'Labor', quantity: 1, unit_price_cents: cents },
    ])
  })

  it('does not send an item the backend would refuse', async () => {
    const { callsTo, user } = await openOrder(order1)

    await openNewItem(user)
    await user.clear(work().getByLabelText('Cantidad'))
    await user.type(work().getByLabelText('Cantidad'), '0')
    await save(user)

    expect(
      work()
        .getAllByRole('alert')
        .map((alert) => alert.textContent),
    ).toEqual([
      'Escribe la descripción',
      'La cantidad debe ser un número entero entre 1 y 9999',
      'Escribe el precio unitario',
    ])

    fireEvent.change(work().getByLabelText('Descripción'), { target: { value: 'd'.repeat(301) } })
    await user.clear(work().getByLabelText('Cantidad'))
    await user.type(work().getByLabelText('Cantidad'), '10000')
    await user.type(work().getByLabelText('Precio unitario'), '1,250.50')
    await save(user)

    expect(
      work()
        .getAllByRole('alert')
        .map((alert) => alert.textContent),
    ).toEqual([
      'No puede tener más de 300 caracteres',
      'La cantidad debe ser un número entero entre 1 y 9999',
      'El precio va en pesos, con hasta dos decimales y sin comas; máximo 999999.99',
    ])
    expect(callsTo(ADD)).toHaveLength(0)
  })

  it('discards a new item on cancel', async () => {
    const { callsTo, user } = await openOrder(order1)

    await openNewItem(user)
    await user.type(work().getByLabelText('Descripción'), 'Labor')
    await user.click(work().getByRole('button', { name: 'Cancelar' }))

    expect(work().queryByLabelText('Descripción')).not.toBeInTheDocument()
    expect(callsTo(ADD)).toHaveLength(0)
    expect(work().getByRole('button', { name: 'Agregar trabajo' })).toBeInTheDocument()
  })

  it('sends only the fields of an item that changed', async () => {
    const updated: WorkItem = { ...workItem1, description: 'Change front brake pads' }
    const { callsTo, user } = await openOrder(worked, {
      [ORDER]: inOrder(
        () => json(200, worked),
        () => json(200, { ...worked, work_items: [updated, workItem2] }),
      ),
      [UPDATE_1]: () => json(200, updated),
    })

    await openEdit(user, 1)
    expect(chosenIn(work().getByLabelText('Tipo'))).toBe('Mano de obra')
    expect(work().getByLabelText('Descripción')).toHaveValue('Change brake pads')
    expect(work().getByLabelText('Cantidad')).toHaveValue('1')
    expect(work().getByLabelText('Precio unitario')).toHaveValue('1250.50')
    expect(work().getByLabelText('Trabajador')).toHaveTextContent('Worker 1')
    await user.clear(work().getByLabelText('Descripción'))
    await user.type(work().getByLabelText('Descripción'), 'Change front brake pads')
    await save(user)

    await formClosed()
    expect(callsTo(UPDATE_1).map((call) => call.body)).toEqual([{ description: 'Change front brake pads' }])
    expect(callsTo(ORDER)).toHaveLength(2)
    expect(listedItems()[0]?.[2]).toBe('Change front brake pads')
  })

  it('sends the kind, the quantity and the price in cents when they changed', async () => {
    const { callsTo, user } = await openOrder(worked, { [UPDATE_2]: () => json(200, workItem2) })

    await openEdit(user, 2)
    await user.click(choiceIn(work().getByLabelText('Tipo'), 'Otro taller'))
    await user.clear(work().getByLabelText('Cantidad'))
    await user.type(work().getByLabelText('Cantidad'), '4')
    await user.clear(work().getByLabelText('Precio unitario'))
    await user.type(work().getByLabelText('Precio unitario'), '500')
    await save(user)

    await formClosed()
    expect(callsTo(UPDATE_2).map((call) => call.body)).toEqual([
      { kind: 'outsourced', quantity: 4, unit_price_cents: 50000 },
    ])
  })

  it('sends a null worker when the worker is removed', async () => {
    const { callsTo, user } = await openOrder(worked, { [UPDATE_1]: () => json(200, workItem1) })

    await openEdit(user, 1)
    await pickOption(user, work().getByLabelText('Trabajador'), 'Sin asignar')
    await save(user)

    await formClosed()
    expect(callsTo(UPDATE_1).map((call) => call.body)).toEqual([{ worker_id: null }])
  })

  it('sends the chosen worker when one is assigned', async () => {
    const { callsTo, user } = await openOrder(worked, { [UPDATE_2]: () => json(200, workItem2) })

    await openEdit(user, 2)
    await pickOption(user, work().getByLabelText('Trabajador'), 'Worker 1')
    await save(user)

    await formClosed()
    expect(callsTo(UPDATE_2).map((call) => call.body)).toEqual([{ worker_id: worker1.id }])
  })

  it('keeps a worker that is no longer active on the item until another is chosen', async () => {
    const { callsTo, user } = await openOrder(worked, { [WORKERS]: () => pageOf([]) })

    await openEdit(user, 1)
    expect(await optionsIn(user, work().getByLabelText('Trabajador'))).toEqual([
      'Sin asignar',
      'Worker 1 (inactivo)',
    ])
    expect(work().getByLabelText('Trabajador')).toHaveTextContent('Worker 1')
    await save(user)

    await formClosed()
    expect(callsTo(UPDATE_1)).toHaveLength(0)
  })

  it('sends nothing when an item is saved without changes', async () => {
    const { callsTo, user } = await openOrder(worked)

    await openEdit(user, 1)
    await user.clear(work().getByLabelText('Precio unitario'))
    await user.type(work().getByLabelText('Precio unitario'), '1250.5')
    await save(user)

    await formClosed()
    expect(callsTo(UPDATE_1)).toHaveLength(0)
    expect(callsTo(ORDER)).toHaveLength(1)
  })

  it('clears the reason of a rejected change when the item is then saved as it was', async () => {
    const { user } = await openOrder(worked, {
      [UPDATE_1]: () => problem(409, 'A finished or cancelled work item cannot be edited'),
    })

    await openEdit(user, 1)
    await user.clear(work().getByLabelText('Precio unitario'))
    await user.type(work().getByLabelText('Precio unitario'), '99')
    await save(user)
    expect(await work().findByRole('alert')).toBeInTheDocument()

    await user.clear(work().getByLabelText('Precio unitario'))
    await user.type(work().getByLabelText('Precio unitario'), '1250.5')
    await save(user)

    await formClosed()
    expect(work().queryByRole('alert')).not.toBeInTheDocument()
  })

  it('holds the status steps of an item while its form is open', async () => {
    const { user } = await openOrder(worked)

    await openEdit(user, 1)

    expect(work().getByRole('button', { name: 'Terminar trabajo 1' })).toBeDisabled()
    expect(work().getByRole('button', { name: 'Cancelar trabajo 1' })).toBeDisabled()
    expect(work().getByRole('button', { name: 'Terminar trabajo 2' })).toBeEnabled()
  })

  it('leaves an item as it was when its edit is cancelled', async () => {
    const { callsTo, user } = await openOrder(worked)

    await openEdit(user, 1)
    await user.clear(work().getByLabelText('Descripción'))
    await user.click(work().getByRole('button', { name: 'Cancelar' }))

    expect(work().queryByLabelText('Descripción')).not.toBeInTheDocument()
    expect(callsTo(UPDATE_1)).toHaveLength(0)
    expect(listedItems()).toEqual([ROW_1, ROW_2])
  })

  it('offers each item the steps its status allows', async () => {
    await openOrder(worked)

    expect(actionsOf(1)).toEqual([
      'Editar trabajo 1',
      'Iniciar trabajo 1',
      'Terminar trabajo 1',
      'Cancelar trabajo 1',
    ])
    expect(actionsOf(2)).toEqual(['Editar trabajo 2', 'Terminar trabajo 2', 'Cancelar trabajo 2'])
  })

  it.each([
    { action: 'Iniciar trabajo 1', route: STATUS_1, status: 'in_progress', label: 'En proceso' },
    { action: 'Terminar trabajo 1', route: STATUS_1, status: 'done', label: 'Terminado' },
    { action: 'Terminar trabajo 2', route: STATUS_2, status: 'done', label: 'Terminado' },
  ] as const)('sends "$status" on "$action" and reads the order again', async (step) => {
    const index = step.route === STATUS_1 ? 0 : 1
    const moved = worked.work_items.map((item, at) =>
      at === index ? { ...item, status: step.status } : item,
    )
    const { callsTo, user } = await openOrder(worked, {
      [ORDER]: inOrder(
        () => json(200, worked),
        () => json(200, { ...worked, work_items: moved }),
      ),
      [step.route]: () => json(200, moved[index]),
    })

    await user.click(work().getByRole('button', { name: step.action }))

    await waitFor(() => expect(listedItems()[index]?.[6]).toBe(step.label))
    expect(callsTo(step.route).map((call) => call.body)).toEqual([{ status: step.status }])
    expect(callsTo(ORDER)).toHaveLength(2)
  })

  it('reopens a finished item and reads the order again', async () => {
    const done: Order = { ...worked, work_items: [{ ...workItem1, status: 'done' }, workItem2] }
    const reopened: WorkItem = { ...workItem1, status: 'in_progress' }
    const { callsTo, user } = await openOrder(done, {
      [ORDER]: inOrder(
        () => json(200, done),
        () => json(200, { ...done, work_items: [reopened, workItem2] }),
      ),
      [STATUS_1]: () => json(200, reopened),
    })

    await user.click(work().getByRole('button', { name: 'Reabrir trabajo 1' }))

    await waitFor(() => expect(listedItems()[0]?.[6]).toBe('En proceso'))
    expect(callsTo(STATUS_1).map((call) => call.body)).toEqual([{ status: 'in_progress' }])
    expect(actionsOf(1)).toEqual(['Editar trabajo 1', 'Terminar trabajo 1', 'Cancelar trabajo 1'])
  })

  it('cancels a finished item with its reason', async () => {
    const done: Order = { ...worked, work_items: [{ ...workItem1, status: 'done' }, workItem2] }
    const { callsTo, user } = await openOrder(done, { [STATUS_1]: () => json(200, workItem1) })

    await user.click(work().getByRole('button', { name: 'Cancelar trabajo 1' }))
    expect(work().getByRole('button', { name: 'Reabrir trabajo 1' })).toBeDisabled()
    await user.type(work().getByLabelText('Motivo de la cancelación'), 'Not charged')
    await save(user)

    await formClosed()
    expect(callsTo(STATUS_1).map((call) => call.body)).toEqual([
      { status: 'cancelled', reason: 'Not charged' },
    ])
  })

  it('asks for the reason before cancelling an item and sends it', async () => {
    const cancelled: WorkItem = { ...workItem1, status: 'cancelled', cancel_reason: 'Customer declined' }
    const { callsTo, user } = await openOrder(worked, {
      [ORDER]: inOrder(
        () => json(200, worked),
        () => json(200, { ...worked, work_items: [cancelled, workItem2] }),
      ),
      [STATUS_1]: () => json(200, cancelled),
    })

    await user.click(work().getByRole('button', { name: 'Cancelar trabajo 1' }))
    expect(work().getByRole('heading', { name: 'Cancelar trabajo 1' })).toBeInTheDocument()
    await save(user)

    expect(work().getByRole('alert')).toHaveTextContent('Escribe el motivo de la cancelación')
    expect(callsTo(STATUS_1)).toHaveLength(0)

    await user.type(work().getByLabelText('Motivo de la cancelación'), ' Customer declined ')
    await save(user)

    await formClosed()
    expect(callsTo(STATUS_1).map((call) => call.body)).toEqual([
      { status: 'cancelled', reason: 'Customer declined' },
    ])
    expect(callsTo(ORDER)).toHaveLength(2)
    expect(listedItems()[0]?.[6]).toBe('Cancelado: Customer declined')
    expect(actionsOf(1)).toEqual([])
  })

  it('does not send a reason longer than the backend takes, and keeps the item when the form is left', async () => {
    const { callsTo, user } = await openOrder(worked)

    await user.click(work().getByRole('button', { name: 'Cancelar trabajo 1' }))
    fireEvent.change(work().getByLabelText('Motivo de la cancelación'), {
      target: { value: 'r'.repeat(301) },
    })
    await save(user)

    expect(work().getByRole('alert')).toHaveTextContent('No puede tener más de 300 caracteres')
    await user.click(work().getByRole('button', { name: 'Cancelar' }))

    expect(work().queryByLabelText('Motivo de la cancelación')).not.toBeInTheDocument()
    expect(callsTo(STATUS_1)).toHaveLength(0)
    expect(listedItems()).toEqual([ROW_1, ROW_2])
  })

  it('shows why a new item was rejected and keeps what was typed', async () => {
    const { callsTo, user } = await openOrder(worked, {
      [ADD]: () => problem(409, 'This order already has the most work items allowed'),
    })

    await openNewItem(user)
    await user.type(work().getByLabelText('Descripción'), 'Labor')
    await user.type(work().getByLabelText('Precio unitario'), '10')
    await save(user)

    expect(await work().findByRole('alert')).toHaveTextContent('Esta orden ya tiene el máximo de trabajos')
    expect(work().getByLabelText('Descripción')).toHaveValue('Labor')
    expect(work().getByLabelText('Precio unitario')).toHaveValue('10')
    expect(callsTo(ORDER)).toHaveLength(1)

    await user.click(work().getByRole('button', { name: 'Cancelar' }))
    expect(work().queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each([
    ['That worker is inactive', 'Ese trabajador está inactivo'],
    ['Worker not found', 'Trabajador no encontrado'],
    [
      'A finished or cancelled work item cannot be edited',
      'Un trabajo terminado o cancelado no se puede editar',
    ],
    ['A cancelled or delivered order cannot be edited', 'Una orden cancelada o entregada no se puede editar'],
  ])('shows why an edit was rejected with "%s" and keeps its form open', async (detail, message) => {
    const { callsTo, user } = await openOrder(worked, { [UPDATE_2]: () => problem(409, detail) })

    await openEdit(user, 2)
    await pickOption(user, work().getByLabelText('Trabajador'), 'Worker 1')
    await save(user)

    expect(await work().findByRole('alert')).toHaveTextContent(message)
    expect(work().getByLabelText('Trabajador')).toHaveTextContent('Worker 1')
    expect(callsTo(ORDER)).toHaveLength(1)
  })

  it.each([
    ['That status change is not allowed', 'Ese cambio de estado no está permitido'],
    ['A reason is only for cancelling', 'El motivo solo se usa al cancelar'],
    ['Work item not found', 'Trabajo no encontrado'],
    ['Order not found', 'Orden no encontrada'],
  ])('shows why a step was rejected with "%s"', async (detail, message) => {
    const { callsTo, user } = await openOrder(worked, { [STATUS_1]: () => problem(409, detail) })

    await user.click(work().getByRole('button', { name: 'Iniciar trabajo 1' }))

    expect(await work().findByRole('alert')).toHaveTextContent(message)
    expect(callsTo(ORDER)).toHaveLength(1)
    expect(listedItems()).toEqual([ROW_1, ROW_2])
  })

  it('shows why a cancellation was rejected and keeps the reason typed', async () => {
    const { user } = await openOrder(worked, {
      [STATUS_1]: () => problem(409, 'A reason is needed to cancel'),
    })

    await user.click(work().getByRole('button', { name: 'Cancelar trabajo 1' }))
    await user.type(work().getByLabelText('Motivo de la cancelación'), 'Customer declined')
    await save(user)

    expect(await work().findByRole('alert')).toHaveTextContent('Se necesita un motivo para cancelar')
    expect(work().getByLabelText('Motivo de la cancelación')).toHaveValue('Customer declined')
  })

  it('lets a finished item be reopened or cancelled, not edited, and a cancelled one nothing', async () => {
    const done: WorkItem = { ...workItem1, status: 'done' }
    const cancelled: WorkItem = { ...workItem2, status: 'cancelled', cancel_reason: 'Out of stock' }
    await openOrder({ ...worked, work_items: [done, cancelled] })

    expect(listedItems().map((row) => row[6])).toEqual(['Terminado', 'Cancelado: Out of stock'])
    expect(actionsOf(1)).toEqual(['Reabrir trabajo 1', 'Cancelar trabajo 1'])
    expect(actionsOf(2)).toEqual([])
    expect(work().getByRole('button', { name: 'Agregar trabajo' })).toBeInTheDocument()
  })

  it.each(['delivered', 'cancelled'] as const)('only shows the work of a %s order', async (status) => {
    await openOrder({ ...worked, status })

    expect(work().queryByRole('button')).not.toBeInTheDocument()
    expect(
      work()
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(HEADERS)
    expect(listedItems()).toEqual([ROW_1, ROW_2])
    expect(totals()).toEqual(['Ref. $900.00', 'M.O. $1,250.50', 'T.O.T. $0.00', 'Total $2,150.50'])
  })

  it('says so when the workers cannot be read, and reads them again on retry', async () => {
    const { callsTo, user } = await openOrder(worked, {
      [WORKERS]: inOrder(
        () => problem(403, 'You do not have permission to do this'),
        () => pageOf([worker1]),
      ),
    })

    await user.click(work().getByRole('button', { name: 'Agregar trabajo' }))

    expect(await work().findByRole('alert')).toHaveTextContent(
      'No se pudieron cargar los trabajadores. No tienes permiso para hacer esto',
    )
    expect(work().queryByLabelText('Descripción')).not.toBeInTheDocument()

    await user.click(work().getByRole('button', { name: 'Reintentar' }))

    expect(await work().findByLabelText('Descripción')).toBeInTheDocument()
    expect(work().queryByRole('alert')).not.toBeInTheDocument()
    expect(await optionsIn(user, work().getByLabelText('Trabajador'))).toEqual(['Sin asignar', 'Worker 1'])
    expect(callsTo(WORKERS)).toHaveLength(2)
  })

  it('closes the form when the workers cannot be read and it is cancelled', async () => {
    const { user } = await openOrder(worked, { [WORKERS]: () => new Error('offline') })

    await user.click(work().getByRole('button', { name: 'Editar trabajo 1' }))
    expect(await work().findByRole('alert')).toHaveTextContent(
      'No se pudieron cargar los trabajadores. Ocurrió un error. Intenta de nuevo.',
    )
    await user.click(work().getByRole('button', { name: 'Cancelar' }))

    expect(work().queryByRole('alert')).not.toBeInTheDocument()
    expect(work().getByRole('button', { name: 'Agregar trabajo' })).toBeInTheDocument()
  })
})
