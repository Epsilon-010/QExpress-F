import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Vehicle } from '../../shared/api/types.ts'
import { choiceIn } from '../../test/choices.ts'
import { json, problem, stubApi } from '../../test/fakeApi.ts'
import { customer1, order1, staff1, vehicle1 } from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'

const CUSTOMERS = 'GET /api/v1/customers'
const CUSTOMER = `GET /api/v1/customers/${customer1.id}`
const VEHICLES = 'GET /api/v1/vehicles'
const CREATE = 'POST /api/v1/orders'
const NEW_FOR_CUSTOMER = `/orders/new?customer=${customer1.id}`

const vehicle2: Vehicle = {
  ...vehicle1,
  id: '66666666-6666-4666-8666-666666666662',
  brand: 'Brand 2',
  model: 'Model 2',
  plates: null,
}

const receptionOf = (...vehicles: Vehicle[]) => ({
  ...sessionOf(staff1),
  [CUSTOMER]: () => json(200, customer1),
  [VEHICLES]: () => json(200, { items: vehicles, total: vehicles.length }),
})

const afterCreating = {
  [CREATE]: () => json(201, order1),
  [`GET /api/v1/orders/${order1.id}`]: () => json(200, order1),
  'GET /api/v1/inventory-concepts': () => json(200, { items: [], total: 0 }),
}

describe('new order', () => {
  it('finds the customer, takes the reception data and opens the created order', async () => {
    const { callsTo, queriesTo } = stubApi({
      ...receptionOf(vehicle1, vehicle2),
      ...afterCreating,
      [CUSTOMERS]: () => json(200, { items: [customer1], total: 1 }),
    })
    const { user } = renderApp('/orders/new')

    await user.type(await screen.findByLabelText('Buscar cliente'), 'Customer')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))
    await user.click(await screen.findByRole('link', { name: 'Customer 1' }))

    expect(queriesTo(CUSTOMERS)).toEqual([{ q: 'Customer', limit: '25', offset: '0' }])
    expect(await screen.findByText('Customer 1 · 555 444 5566')).toBeInTheDocument()
    await user.click(await screen.findByRole('radio', { name: 'Brand 2 Model 2 · sin placas' }))
    fireEvent.change(screen.getByLabelText('Entrega prometida'), { target: { value: '2026-12-20T10:30' } })
    await user.type(screen.getByLabelText('Kilometraje'), '45200')
    await user.click(choiceIn(screen.getByLabelText('Nivel de gasolina'), '3/4'))
    await user.type(screen.getByLabelText('Torre'), ' T1 ')
    await user.type(screen.getByLabelText('Color'), 'Red')
    await user.type(screen.getByLabelText('Teléfono para avisar'), '555 000 1122')
    await user.click(choiceIn(screen.getByLabelText('Forma de pago'), 'Transferencia'))
    await user.type(screen.getByLabelText('Notas'), 'Check brakes')
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })).toBeInTheDocument()
    expect(window.location.pathname).toBe(`/orders/${order1.id}`)
    expect(callsTo(CREATE).map((call) => call.body)).toEqual([
      {
        customer_id: customer1.id,
        vehicle_id: vehicle2.id,
        promised_at: new Date('2026-12-20T10:30').toISOString(),
        odometer_km: 45200,
        fuel_level: '3/4',
        tower: 'T1',
        color_tag: 'Red',
        notify_phone: '555 000 1122',
        payment_method: 'transfer',
        notes: 'Check brakes',
      },
    ])
    expect(queriesTo(VEHICLES)).toEqual([{ customer_id: customer1.id, limit: '100', offset: '0' }])
  })

  it('takes the only vehicle of the customer and sends no blank field', async () => {
    const { callsTo } = stubApi({ ...receptionOf(vehicle1), ...afterCreating })
    const { user } = renderApp(NEW_FOR_CUSTOMER)

    expect(await screen.findByRole('radio', { name: 'Brand 1 Model 1 · ABC1234' })).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
    expect(callsTo(CREATE).map((call) => call.body)).toEqual([
      { customer_id: customer1.id, vehicle_id: vehicle1.id },
    ])
  })

  it('sends the reception date only when one was written', async () => {
    const { callsTo } = stubApi({ ...receptionOf(vehicle1), ...afterCreating })
    const { user } = renderApp(NEW_FOR_CUSTOMER)

    const date = await screen.findByLabelText('Ingreso')
    expect(date).toHaveValue('')
    expect(date).toHaveAccessibleDescription('Opcional. Vacía significa ahora.')
    fireEvent.change(date, { target: { value: '2026-12-01T08:30' } })
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
    expect(callsTo(CREATE).map((call) => call.body)).toEqual([
      {
        customer_id: customer1.id,
        vehicle_id: vehicle1.id,
        received_at: new Date('2026-12-01T08:30').toISOString(),
      },
    ])
  })

  it('says that the vehicle already has an open order', async () => {
    stubApi({
      ...receptionOf(vehicle1),
      [CREATE]: () => problem(409, 'That vehicle already has an open order'),
    })
    const { user } = renderApp(NEW_FOR_CUSTOMER)

    await screen.findByRole('radio', { name: 'Brand 1 Model 1 · ABC1234' })
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Ese vehículo ya tiene una orden abierta')
  })

  it('asks for the vehicle when the customer has several and none is chosen', async () => {
    const { callsTo } = stubApi(receptionOf(vehicle1, vehicle2))
    const { user } = renderApp(NEW_FOR_CUSTOMER)

    await screen.findByRole('radio', { name: 'Brand 1 Model 1 · ABC1234' })
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Elige el vehículo que se recibe')
    expect(callsTo(CREATE)).toHaveLength(0)

    await user.click(screen.getByRole('radio', { name: 'Brand 1 Model 1 · ABC1234' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('rejects a wrong odometer, phone or too long text before sending', async () => {
    const { callsTo } = stubApi(receptionOf(vehicle1))
    const { user } = renderApp(NEW_FOR_CUSTOMER)

    await user.type(await screen.findByLabelText('Kilometraje'), '45.2')
    await user.type(screen.getByLabelText('Teléfono para avisar'), '123')
    await user.type(screen.getByLabelText('Torre'), 'T'.repeat(21))
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([
      'El kilometraje debe ser un número entero de hasta 7 dígitos',
      'No puede tener más de 20 caracteres',
      'El teléfono debe tener al menos 7 dígitos y no más de 20 caracteres',
    ])
    expect(callsTo(CREATE)).toHaveLength(0)
  })

  it('shows the reason when the order is rejected and stays on the form', async () => {
    stubApi({
      ...receptionOf(vehicle1),
      [CREATE]: () => problem(409, 'The promised date cannot be before the reception'),
    })
    const { user } = renderApp(NEW_FOR_CUSTOMER)

    await screen.findByRole('radio', { name: 'Brand 1 Model 1 · ABC1234' })
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La entrega prometida no puede ser anterior al ingreso',
    )
    expect(window.location.pathname).toBe('/orders/new')
  })

  it('sends to the page of a customer that has no vehicles', async () => {
    stubApi(receptionOf())

    renderApp(NEW_FOR_CUSTOMER)

    expect(await screen.findByText('Este cliente no tiene vehículos registrados.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Registrar un vehículo' })).toHaveAttribute(
      'href',
      `/customers/${customer1.id}`,
    )
    expect(screen.queryByRole('button', { name: 'Crear orden' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cambiar cliente' })).toHaveAttribute('href', '/orders/new')
  })

  it('explains that the customer does not exist and asks for no vehicles', async () => {
    const { callsTo } = stubApi({
      ...sessionOf(staff1),
      [CUSTOMER]: () => problem(404, 'Customer not found'),
    })

    renderApp(NEW_FOR_CUSTOMER)

    expect(await screen.findByRole('alert')).toHaveTextContent('Cliente no encontrado')
    expect(callsTo(VEHICLES)).toHaveLength(0)
  })

  it('says when the search finds no customer and when there are more than the ones shown', async () => {
    let total = 0
    stubApi({
      ...sessionOf(staff1),
      [CUSTOMERS]: () => json(200, { items: total === 0 ? [] : [customer1], total }),
    })
    const { user } = renderApp('/orders/new')

    await user.click(await screen.findByRole('button', { name: 'Buscar' }))
    expect(await screen.findByText('No hay clientes con ese dato.')).toBeInTheDocument()

    total = 40
    await user.type(screen.getByLabelText('Buscar cliente'), 'Cust')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))
    expect(await screen.findByText('Hay más clientes; escribe más para acotar.')).toBeInTheDocument()
  })

  it('goes back to the orders when the reception is cancelled', async () => {
    const { callsTo } = stubApi({
      ...receptionOf(vehicle1),
      'GET /api/v1/orders': () => json(200, { items: [], total: 0 }),
    })
    const { user } = renderApp(NEW_FOR_CUSTOMER)

    await user.click(await screen.findByRole('button', { name: 'Cancelar' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Órdenes' })).toBeInTheDocument()
    expect(callsTo(CREATE)).toHaveLength(0)
  })

  it('shows the reason and no form when the vehicles or the customers cannot be read', async () => {
    stubApi({
      ...sessionOf(staff1),
      [CUSTOMER]: () => json(200, customer1),
      [VEHICLES]: () => problem(500, 'Internal error'),
      [CUSTOMERS]: () => problem(500, 'Internal error'),
    })

    const { user, unmount } = renderApp(NEW_FOR_CUSTOMER)
    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
    expect(screen.queryByRole('button', { name: 'Crear orden' })).not.toBeInTheDocument()
    unmount()

    renderApp('/orders/new')
    await user.click(await screen.findByRole('button', { name: 'Buscar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('opens the new order of a customer from its page', async () => {
    stubApi(receptionOf(vehicle1))

    const { user } = renderApp(`/customers/${customer1.id}`)
    await user.click(await screen.findByRole('link', { name: 'Nueva orden' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Nueva orden' })).toBeInTheDocument()
    expect(window.location.search).toBe(`?customer=${customer1.id}`)
  })
})
