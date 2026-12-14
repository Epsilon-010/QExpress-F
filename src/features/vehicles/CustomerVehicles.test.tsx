import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Vehicle } from '../../shared/api/types.ts'
import { inOrder, json, problem, stubApi } from '../../test/fakeApi.ts'
import { customer1, staff1, vehicle1 } from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'

const LIST = 'GET /api/v1/vehicles'
const CREATE = 'POST /api/v1/vehicles'
const VEHICLE_PATH = `/api/v1/vehicles/${vehicle1.id}`
const UPDATE = `PATCH ${VEHICLE_PATH}`

const vehicle2: Vehicle = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  customer_id: customer1.id,
  brand: 'Brand 2',
  model: 'Model 2',
  type: null,
  color: null,
  plates: null,
  vin: null,
  engine_number: null,
  created_at: '2026-12-14T16:00:00Z',
}

const pageOf =
  (...items: Vehicle[]) =>
  () =>
    json(200, { items, total: items.length })

async function openCustomer(routes: Parameters<typeof stubApi>[0]) {
  const api = stubApi({
    ...sessionOf(staff1),
    [`GET /api/v1/customers/${customer1.id}`]: () => json(200, customer1),
    [LIST]: pageOf(vehicle1, vehicle2),
    ...routes,
  })
  const { user } = renderApp(`/customers/${customer1.id}`)
  await screen.findByRole('heading', { level: 2, name: 'Vehículos' })
  await screen.findByRole('table')
  return { ...api, user }
}

const cellsOf = (name: string) =>
  within(screen.getByRole('row', { name: new RegExp(name) }))
    .getAllByRole('cell')
    .map((cell) => cell.textContent)
    .slice(0, 7)

describe('vehicles of a customer', () => {
  it('lists each vehicle with its data', async () => {
    await openCustomer({})

    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Marca',
      'Modelo',
      'Tipo',
      'Color',
      'Placas',
      'N.º de serie',
      'N.º de motor',
      'Acciones',
    ])
    expect(cellsOf('Brand 1')).toEqual([
      'Brand 1',
      'Model 1',
      'Sedan',
      'Gray',
      'ABC1234',
      '1HGCM82633A004352',
      'ENG001',
    ])
    expect(cellsOf('Brand 2')).toEqual(['Brand 2', 'Model 2', '—', '—', '—', '—', '—'])
  })

  it('says so when the customer has no vehicles', async () => {
    stubApi({
      ...sessionOf(staff1),
      [`GET /api/v1/customers/${customer1.id}`]: () => json(200, customer1),
      [LIST]: pageOf(),
    })

    renderApp(`/customers/${customer1.id}`)

    expect(await screen.findByText('Este cliente no tiene vehículos registrados.')).toBeInTheDocument()
  })

  it('explains a vehicle list that could not be loaded', async () => {
    stubApi({
      ...sessionOf(staff1),
      [`GET /api/v1/customers/${customer1.id}`]: () => json(200, customer1),
      [LIST]: () => new TypeError('Failed to fetch'),
    })

    renderApp(`/customers/${customer1.id}`)

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
    expect(screen.getByRole('heading', { level: 1, name: 'Customer 1' })).toBeInTheDocument()
  })

  it('creates a vehicle for this customer without its blank fields and reloads the list', async () => {
    const { user, callsTo } = await openCustomer({
      [LIST]: inOrder(pageOf(vehicle1), pageOf(vehicle1, vehicle2)),
      [CREATE]: () => json(201, vehicle2),
    })

    await user.click(screen.getByRole('button', { name: 'Nuevo vehículo' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Nuevo vehículo' })).toHaveFocus()
    await user.type(screen.getByLabelText('Marca'), ' Brand 2 ')
    await user.type(screen.getByLabelText('Modelo'), 'Model 2')
    await user.type(screen.getByLabelText('Placas'), 'xyz-98-76')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('row', { name: /Brand 2/ })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Nuevo vehículo' })).not.toBeInTheDocument()
    expect(callsTo(CREATE)).toEqual([
      {
        method: 'POST',
        path: '/api/v1/vehicles',
        body: { customer_id: customer1.id, brand: 'Brand 2', model: 'Model 2', plates: 'xyz-98-76' },
      },
    ])
    expect(callsTo(LIST)).toHaveLength(2)
  })

  it('shows each validation message next to its field and sends nothing', async () => {
    const { user, callsTo } = await openCustomer({})

    await user.click(screen.getByRole('button', { name: 'Nuevo vehículo' }))
    await user.type(screen.getByLabelText('Placas'), 'AB/12')
    await user.type(screen.getByLabelText('Número de serie'), 'AB1')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.getByLabelText('Marca')).toHaveAccessibleDescription('Escribe la marca')
    expect(screen.getByLabelText('Modelo')).toHaveAccessibleDescription('Escribe el modelo')
    expect(screen.getByLabelText('Placas')).toHaveAccessibleDescription(
      'Opcional. Las placas solo pueden tener letras, números, espacios y guiones (máximo 15 letras o números)',
    )
    expect(screen.getByLabelText('Número de serie')).toHaveAccessibleDescription(
      'Opcional. El número de serie debe tener entre 5 y 17 letras o números',
    )
    expect(callsTo(CREATE)).toHaveLength(0)
  })

  it('keeps the form open and explains that the serial number is already registered', async () => {
    const { user } = await openCustomer({
      [CREATE]: () => problem(409, 'That serial number is already registered'),
    })

    await user.click(screen.getByRole('button', { name: 'Nuevo vehículo' }))
    await user.type(screen.getByLabelText('Marca'), 'Brand 2')
    await user.type(screen.getByLabelText('Modelo'), 'Model 2')
    await user.type(screen.getByLabelText('Número de serie'), '1HGCM82633A004352')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Ese número de serie ya está registrado')
    expect(screen.getByLabelText('Marca')).toHaveValue('Brand 2')
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  })

  it('explains that the customer no longer exists when the vehicle is created', async () => {
    const { user } = await openCustomer({ [CREATE]: () => problem(404, 'Customer not found') })

    await user.click(screen.getByRole('button', { name: 'Nuevo vehículo' }))
    await user.type(screen.getByLabelText('Marca'), 'Brand 2')
    await user.type(screen.getByLabelText('Modelo'), 'Model 2')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Cliente no encontrado')
  })

  it('edits a vehicle from its stored values and sends only what changed, clearing an emptied field', async () => {
    const edited: Vehicle = { ...vehicle1, color: 'Blue', engine_number: null }
    const { user, callsTo } = await openCustomer({
      [LIST]: inOrder(pageOf(vehicle1), pageOf(edited)),
      [UPDATE]: () => json(200, edited),
    })

    await user.click(screen.getByRole('button', { name: 'Editar Brand 1 Model 1' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Editar vehículo' })).toHaveFocus()
    expect(screen.getByLabelText('Marca')).toHaveValue('Brand 1')
    expect(screen.getByLabelText('Modelo')).toHaveValue('Model 1')
    expect(screen.getByLabelText('Tipo')).toHaveValue('Sedan')
    expect(screen.getByLabelText('Placas')).toHaveValue('ABC1234')
    expect(screen.getByLabelText('Número de serie')).toHaveValue('1HGCM82633A004352')
    await user.clear(screen.getByLabelText('Color'))
    await user.type(screen.getByLabelText('Color'), 'Blue')
    await user.clear(screen.getByLabelText('Número de motor'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('cell', { name: 'Blue' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Editar vehículo' })).not.toBeInTheDocument()
    expect(callsTo(UPDATE)).toEqual([
      { method: 'PATCH', path: VEHICLE_PATH, body: { color: 'Blue', engine_number: '' } },
    ])
  })

  it('closes the form without a request when nothing changed', async () => {
    const { user, callsTo } = await openCustomer({})

    await user.click(screen.getByRole('button', { name: 'Editar Brand 1 Model 1' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.queryByRole('heading', { level: 2, name: 'Editar vehículo' })).not.toBeInTheDocument()
    expect(callsTo(UPDATE)).toHaveLength(0)
  })

  it('explains that the vehicle no longer exists', async () => {
    const { user } = await openCustomer({ [UPDATE]: () => problem(404, 'Vehicle not found') })

    await user.click(screen.getByRole('button', { name: 'Editar Brand 1 Model 1' }))
    await user.type(screen.getByLabelText('Color'), 'ish')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Vehículo no encontrado')
  })

  it('disables the actions of the row being saved', async () => {
    const { user } = await openCustomer({ [UPDATE]: () => new Promise<Response>(() => {}) })

    await user.click(screen.getByRole('button', { name: 'Editar Brand 1 Model 1' }))
    await user.type(screen.getByLabelText('Color'), 'ish')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('button', { name: 'Guardando…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Editar Brand 1 Model 1' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Editar Brand 2 Model 2' })).toBeEnabled()
  })
})
