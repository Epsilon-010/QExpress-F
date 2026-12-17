import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Worker } from '../../shared/api/types.ts'
import { pickOption } from '../../test/controls.ts'
import { inOrder, json, pageOf, problem, stubApi } from '../../test/fakeApi.ts'
import { admin1, staff1, worker1 } from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'

const LIST = 'GET /api/v1/workers'
const CREATE = 'POST /api/v1/workers'
const WORKER_PATH = `/api/v1/workers/${worker1.id}`
const UPDATE = `PATCH ${WORKER_PATH}`

const worker2: Worker = {
  ...worker1,
  id: '77777777-7777-4777-8777-777777777777',
  name: 'Worker 2',
  phone: null,
  specialty: null,
}

const listOf =
  (...workers: Worker[]) =>
  () =>
    pageOf(workers)

async function openWorkers(routes: Parameters<typeof stubApi>[0]) {
  const api = stubApi({ ...sessionOf(staff1), [LIST]: listOf(worker1, worker2), ...routes })
  const { user } = renderApp('/workers')
  await screen.findByRole('heading', { level: 1, name: 'Trabajadores' })
  await screen.findByRole('table')
  return { ...api, user }
}

const rowOf = (name: string) => within(screen.getByRole('row', { name: new RegExp(name) }))
const cellsOf = (name: string) =>
  rowOf(name)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)
    .slice(0, 4)

describe('workers list', () => {
  it('lists the active workers with name, phone, specialty and whether each is active', async () => {
    const { queriesTo } = await openWorkers({})

    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Nombre',
      'Teléfono',
      'Especialidad',
      'Activo',
      'Acciones',
    ])
    expect(cellsOf('Worker 1')).toEqual(['Worker 1', '555 111 2233', 'Engines', 'Sí'])
    expect(cellsOf('Worker 2')).toEqual(['Worker 2', '—', '—', 'Sí'])
    expect(screen.getByLabelText('Mostrar')).toHaveTextContent('Activos')
    expect(queriesTo(LIST)).toEqual([{ limit: '25', active: 'true' }])
  })

  it('moves between pages, asks for each once and starts over when the filter changes', async () => {
    const { user, queriesTo } = await openWorkers({
      [LIST]: inOrder(
        () => pageOf([worker1], 26, worker1.id),
        () => pageOf([worker2], 26),
        () => pageOf([worker1], 26, worker1.id),
        () => pageOf([worker2], 26),
        listOf(worker2),
      ),
    })
    expect(screen.getByText('Mostrando 1–1 de 26')).toBeInTheDocument()

    await user.dblClick(screen.getByRole('button', { name: 'Siguiente' }))
    expect(await screen.findByRole('row', { name: /Worker 2/ })).toBeInTheDocument()
    expect(screen.getByText('Mostrando 26–26 de 26')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Anterior' }))
    await screen.findByRole('row', { name: /Worker 1/ })
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await screen.findByRole('row', { name: /Worker 2/ })
    await pickOption(user, screen.getByLabelText('Mostrar'), 'Todos')

    expect(await screen.findByText('Mostrando 1–1 de 1')).toBeInTheDocument()
    const first = { limit: '25', active: 'true' }
    const second = { ...first, cursor: worker1.id }
    expect(queriesTo(LIST)).toEqual([first, second, first, second, { limit: '25' }])
  })

  it('asks for the inactive workers or for all of them when the filter changes', async () => {
    const inactive: Worker = { ...worker2, is_active: false }
    const { user, queriesTo } = await openWorkers({
      [LIST]: inOrder(listOf(worker1), listOf(inactive), listOf(worker1, inactive)),
    })

    await pickOption(user, screen.getByLabelText('Mostrar'), 'Inactivos')
    expect(await screen.findByRole('row', { name: /Worker 2/ })).toBeInTheDocument()
    expect(cellsOf('Worker 2')[3]).toBe('No')
    expect(screen.queryByRole('row', { name: /Worker 1/ })).not.toBeInTheDocument()

    await pickOption(user, screen.getByLabelText('Mostrar'), 'Todos')
    expect(await screen.findByRole('row', { name: /Worker 1/ })).toBeInTheDocument()
    expect(queriesTo(LIST)).toEqual([
      { limit: '25', active: 'true' },
      { limit: '25', active: 'false' },
      { limit: '25' },
    ])
  })

  it('says so when there is no worker to show', async () => {
    stubApi({ ...sessionOf(staff1), [LIST]: listOf() })

    renderApp('/workers')

    expect(await screen.findByText('No hay trabajadores para mostrar.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('explains a list that could not be loaded', async () => {
    stubApi({ ...sessionOf(staff1), [LIST]: () => new TypeError('Failed to fetch') })

    renderApp('/workers')

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
  })

  it.each([admin1, staff1])('is reachable from the navigation for $role', async (account) => {
    stubApi({ ...sessionOf(account), [LIST]: listOf(worker1) })

    const { user } = renderApp('/')
    await user.click(await screen.findByRole('link', { name: 'Trabajadores' }))

    expect(await screen.findByRole('row', { name: /Worker 1/ })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/workers')
  })
})

describe('create worker', () => {
  it('sends the new worker without its blank fields, closes the form and reloads the list', async () => {
    const worker3: Worker = { ...worker2, id: '88888888-8888-4888-8888-888888888888', name: 'Worker 3' }
    const { user, callsTo } = await openWorkers({
      [LIST]: inOrder(listOf(worker1), listOf(worker1, worker3)),
      [CREATE]: () => json(201, worker3),
    })

    await user.click(screen.getByRole('button', { name: 'Nuevo trabajador' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Nuevo trabajador' })).toHaveFocus()
    await user.type(screen.getByLabelText('Nombre'), ' Worker 3 ')
    await user.type(screen.getByLabelText('Teléfono'), '555 123 4567')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('row', { name: /Worker 3/ })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Nuevo trabajador' })).not.toBeInTheDocument()
    expect(callsTo(CREATE)).toEqual([
      {
        method: 'POST',
        path: '/api/v1/workers',
        body: { name: 'Worker 3', phone: '555 123 4567', is_active: true },
      },
    ])
    expect(callsTo(LIST)).toHaveLength(2)
  })

  it('shows each validation message next to its field and sends nothing', async () => {
    const { user, callsTo } = await openWorkers({})

    await user.click(screen.getByRole('button', { name: 'Nuevo trabajador' }))
    await user.type(screen.getByLabelText('Teléfono'), '12345')
    await user.type(screen.getByLabelText('Especialidad'), 'x'.repeat(121))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.getByLabelText('Nombre')).toHaveAccessibleDescription('Escribe el nombre')
    expect(screen.getByLabelText('Teléfono')).toHaveAccessibleDescription(
      'Opcional. El teléfono debe tener al menos 7 dígitos y no más de 20 caracteres',
    )
    expect(screen.getByLabelText('Especialidad')).toHaveAccessibleDescription(
      'Opcional. No puede tener más de 120 caracteres',
    )
    expect(screen.getByLabelText('Nombre')).toBeInvalid()
    expect(callsTo(CREATE)).toHaveLength(0)
  })

  it('keeps the form open and explains a rejected worker', async () => {
    const { user } = await openWorkers({ [CREATE]: () => problem(422, 'Invalid input') })

    await user.click(screen.getByRole('button', { name: 'Nuevo trabajador' }))
    await user.type(screen.getByLabelText('Nombre'), 'Worker 3')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
    expect(screen.getByLabelText('Nombre')).toHaveValue('Worker 3')
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  })

  it('closes the form without sending anything when cancelled', async () => {
    const { user, callsTo } = await openWorkers({})

    await user.click(screen.getByRole('button', { name: 'Nuevo trabajador' }))
    await user.type(screen.getByLabelText('Nombre'), 'Worker 3')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByLabelText('Nombre')).not.toBeInTheDocument()
    expect(callsTo(CREATE)).toHaveLength(0)
  })
})

describe('edit worker', () => {
  it('starts from the stored values and sends only what changed, clearing an emptied field', async () => {
    const edited: Worker = { ...worker1, name: 'Worker 9', specialty: null }
    const { user, callsTo } = await openWorkers({
      [LIST]: inOrder(listOf(worker1), listOf(edited)),
      [UPDATE]: () => json(200, edited),
    })

    await user.click(screen.getByRole('button', { name: 'Editar Worker 1' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Editar trabajador' })).toHaveFocus()
    expect(screen.getByLabelText('Nombre')).toHaveValue('Worker 1')
    expect(screen.getByLabelText('Teléfono')).toHaveValue('555 111 2233')
    expect(screen.getByLabelText('Especialidad')).toHaveValue('Engines')
    await user.clear(screen.getByLabelText('Nombre'))
    await user.type(screen.getByLabelText('Nombre'), 'Worker 9')
    await user.clear(screen.getByLabelText('Especialidad'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('row', { name: /Worker 9/ })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Editar trabajador' })).not.toBeInTheDocument()
    expect(callsTo(UPDATE)).toEqual([
      { method: 'PATCH', path: WORKER_PATH, body: { name: 'Worker 9', specialty: '' } },
    ])
  })

  it('closes the form without a request when nothing changed', async () => {
    const { user, callsTo } = await openWorkers({})

    await user.click(screen.getByRole('button', { name: 'Editar Worker 1' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.queryByRole('heading', { level: 2, name: 'Editar trabajador' })).not.toBeInTheDocument()
    expect(callsTo(UPDATE)).toHaveLength(0)
  })

  it('explains that the worker no longer exists', async () => {
    const { user } = await openWorkers({ [UPDATE]: () => problem(404, 'Worker not found') })

    await user.click(screen.getByRole('button', { name: 'Editar Worker 1' }))
    await user.type(screen.getByLabelText('Nombre'), ' B')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Trabajador no encontrado')
    expect(screen.getByRole('heading', { level: 2, name: 'Editar trabajador' })).toBeInTheDocument()
  })
})

describe('deactivate and reactivate worker', () => {
  it('deactivates an active worker and reloads the list', async () => {
    const { user, callsTo } = await openWorkers({
      [LIST]: inOrder(listOf(worker1, worker2), listOf(worker2)),
      [UPDATE]: () => json(200, { ...worker1, is_active: false }),
    })

    await user.click(screen.getByRole('button', { name: 'Desactivar Worker 1' }))

    expect(await screen.findByRole('row', { name: /Worker 2/ })).toBeInTheDocument()
    await expect.poll(() => screen.queryByRole('row', { name: /Worker 1/ })).toBeNull()
    expect(callsTo(UPDATE)).toEqual([{ method: 'PATCH', path: WORKER_PATH, body: { is_active: false } }])
    expect(callsTo(LIST)).toHaveLength(2)
  })

  it('reactivates an inactive worker', async () => {
    const inactive: Worker = { ...worker1, is_active: false }
    const { user, callsTo } = await openWorkers({
      [LIST]: listOf(inactive),
      [UPDATE]: () => json(200, worker1),
    })

    expect(screen.queryByRole('button', { name: 'Desactivar Worker 1' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reactivar Worker 1' }))

    await expect.poll(() => callsTo(LIST)).toHaveLength(2)
    expect(callsTo(UPDATE)).toEqual([{ method: 'PATCH', path: WORKER_PATH, body: { is_active: true } }])
  })

  it('disables the actions of the row being saved and leaves the other rows usable', async () => {
    const { user } = await openWorkers({ [UPDATE]: () => new Promise<Response>(() => {}) })

    await user.click(screen.getByRole('button', { name: 'Desactivar Worker 1' }))

    expect(screen.getByRole('button', { name: 'Desactivar Worker 1' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Editar Worker 1' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Desactivar Worker 2' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Editar Worker 2' })).toBeEnabled()
  })

  it('explains a failed change and enables the row again', async () => {
    const { user } = await openWorkers({ [UPDATE]: () => problem(404, 'Worker not found') })

    await user.click(screen.getByRole('button', { name: 'Desactivar Worker 1' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Trabajador no encontrado')
    expect(screen.getByRole('button', { name: 'Desactivar Worker 1' })).toBeEnabled()
  })

  it('offers no way to delete a worker', async () => {
    await openWorkers({})

    expect(screen.queryByRole('button', { name: /Eliminar/ })).not.toBeInTheDocument()
  })
})
