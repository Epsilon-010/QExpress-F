import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Customer, Vehicle } from '../../shared/api/types.ts'
import { choiceIn } from '../../test/choices.ts'
import { pickMoment } from '../../test/controls.ts'
import { inOrder, json, problem, stubApi } from '../../test/fakeApi.ts'
import {
  antennaConcept,
  batteryConcept,
  customer1,
  order1,
  otherConcept,
  staff1,
  vehicle1,
} from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { readNewOrderDraft } from './newOrderDraft.ts'
import { sessionOf } from '../../test/sessions.ts'

const CUSTOMERS = 'GET /api/v1/customers'
const CUSTOMER = `GET /api/v1/customers/${customer1.id}`
const VEHICLES = 'GET /api/v1/vehicles'
const CREATE = 'POST /api/v1/receptions'
const CATALOG = 'GET /api/v1/inventory-concepts'
const NEW_FOR_CUSTOMER = `/orders/new?customer=${customer1.id}`

const vehicle2: Vehicle = {
  ...vehicle1,
  id: '66666666-6666-4666-8666-666666666662',
  brand: 'Brand 2',
  model: 'Model 2',
  plates: null,
}

const catalog = {
  [CATALOG]: () => json(200, { items: [antennaConcept, batteryConcept, otherConcept], total: 3 }),
}

/** A signed-in staff member on the reception screen, which reads the catalog of the inventory. */
const staffAtReception = () => ({ ...sessionOf(staff1), ...catalog })

const receptionOf = (...vehicles: Vehicle[]) => ({
  ...staffAtReception(),
  [CUSTOMER]: () => json(200, customer1),
  [VEHICLES]: () => json(200, { items: vehicles, total: vehicles.length }),
})

const afterCreating = {
  [CREATE]: () => json(201, order1),
  [`GET /api/v1/orders/${order1.id}`]: () => json(200, order1),
}

const noMatches = { [CUSTOMERS]: () => json(200, { items: [], total: 0 }) }

/** The id that names the request: it is random, so only its presence is compared. */
const request_id: unknown = expect.any(String)

type User = ReturnType<typeof renderApp>['user']

const MORE_OF_RECEPTION = 'Más datos de la recepción'

async function typeNewCustomerAndVehicle(user: User) {
  await user.type(await screen.findByLabelText('Nombre'), ' Guest 1 ')
  await user.type(screen.getByLabelText('Teléfono'), '555 000 1122')
  await user.type(screen.getByLabelText('Marca'), 'Brand 1')
  await user.type(screen.getByLabelText('Modelo'), 'Model 1')
}

describe('new order', () => {
  it('registers a new customer, its vehicle and the order with one request', async () => {
    const { calls, callsTo } = stubApi({ ...staffAtReception(), ...noMatches, ...afterCreating })
    const { user } = renderApp('/orders/new')

    await typeNewCustomerAndVehicle(user)
    await user.click(screen.getByRole('button', { name: 'Más datos del cliente' }))
    await user.type(screen.getByLabelText('Código postal'), '64000')
    await user.type(screen.getByLabelText('Placas'), 'abc-1234')
    await user.click(screen.getByRole('button', { name: 'Más datos del vehículo' }))
    await user.type(screen.getByLabelText('Tipo'), 'Sedan')
    await user.type(screen.getByLabelText('Kilometraje'), '45200')
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })).toBeInTheDocument()
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1)
    expect(callsTo(CREATE)[0]?.body).toEqual({
      request_id,
      customer: { name: 'Guest 1', phone: '555 000 1122', postal_code: '64000' },
      vehicle: { brand: 'Brand 1', model: 'Model 1', plates: 'abc-1234', type: 'Sedan' },
      odometer_km: 45200,
    })
  })

  it('names every attempt of one reception with the same id, so an answer that was lost repeats nothing', async () => {
    const { callsTo } = stubApi({
      ...staffAtReception(),
      ...noMatches,
      ...afterCreating,
      [CREATE]: inOrder(
        () => Promise.reject(new TypeError('Failed to fetch')),
        () => json(201, order1),
      ),
    })
    const { user } = renderApp('/orders/new')

    await typeNewCustomerAndVehicle(user)
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre')).toHaveValue(' Guest 1 ')
    expect(screen.getByLabelText('Marca')).toHaveValue('Brand 1')
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })).toBeInTheDocument()
    const [first, second] = callsTo(CREATE).map((call) => call.body)
    expect(second).toEqual(first)
  })

  it('names another reception with another id', async () => {
    const { callsTo } = stubApi({ ...receptionOf(vehicle1), ...afterCreating })

    const receive = async () => {
      const { user, unmount } = renderApp(NEW_FOR_CUSTOMER)
      await screen.findByRole('radio', { name: 'Brand 1 Model 1 · ABC1234' })
      await user.click(screen.getByRole('button', { name: 'Crear orden' }))
      await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
      unmount()
    }
    await receive()
    await receive()

    // Everything but the id is the same in both.
    const bodies = callsTo(CREATE).map((call) => JSON.stringify(call.body))
    expect(new Set(bodies).size).toBe(2)
  })

  it('says that the order was already stored when its data changed after a lost answer', async () => {
    stubApi({
      ...receptionOf(vehicle1),
      [CREATE]: () => problem(409, 'That reception was already stored with other data'),
    })
    const { user } = renderApp(NEW_FOR_CUSTOMER)

    await screen.findByRole('radio', { name: 'Brand 1 Model 1 · ABC1234' })
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Esta orden ya se guardó con los datos anteriores. Búscala en Órdenes para corregirla.',
    )
  })

  it('asks for the customer and the vehicle before sending anything', async () => {
    const { calls } = stubApi(staffAtReception())
    const { user } = renderApp('/orders/new')

    await user.click(await screen.findByRole('button', { name: 'Crear orden' }))

    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([
      'Escribe la marca',
      'Escribe el modelo',
      'Escribe el nombre',
    ])
    expect(screen.getByLabelText('Marca')).toHaveFocus()
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(0)
  })

  it('receives a customer known only by its name, new or already registered', async () => {
    const nameOnly: Customer = { ...customer1, name: 'Guest 1', phone: null, rfc: null }
    const { callsTo } = stubApi({
      ...receptionOf(vehicle1),
      ...afterCreating,
      [CUSTOMERS]: () => json(200, { items: [nameOnly], total: 1 }),
    })
    const { user, unmount } = renderApp('/orders/new')

    await user.type(await screen.findByLabelText('Nombre'), 'Guest 1')
    await user.type(screen.getByLabelText('Marca'), 'Brand 1')
    await user.type(screen.getByLabelText('Modelo'), 'Model 1')
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))
    await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
    expect(callsTo(CREATE)[0]?.body).toMatchObject({ customer: { name: 'Guest 1' } })
    expect(callsTo(CREATE)[0]?.body).not.toHaveProperty('customer.phone')
    unmount()

    renderApp('/orders/new')
    await user.type(await screen.findByLabelText('Nombre'), 'Guest')
    await user.click(await screen.findByRole('button', { name: 'Usar a Guest 1' }))
    expect(await screen.findByText('Guest 1')).toBeInTheDocument()
  })

  it('adds another vehicle to a registered customer', async () => {
    const { callsTo } = stubApi({ ...receptionOf(vehicle1), ...afterCreating })
    const { user } = renderApp(NEW_FOR_CUSTOMER)

    await user.click(await screen.findByRole('radio', { name: 'Otro vehículo' }))
    await user.type(screen.getByLabelText('Marca'), 'Brand 2')
    await user.type(screen.getByLabelText('Modelo'), 'Model 2')
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
    expect(callsTo(CREATE)[0]?.body).toEqual({
      request_id,
      customer: customer1.id,
      vehicle: { brand: 'Brand 2', model: 'Model 2' },
    })
  })

  it('offers the registered customer while its name is typed, takes the reception data and opens the created order', async () => {
    const { callsTo, queriesTo } = stubApi({
      ...receptionOf(vehicle1, vehicle2),
      ...afterCreating,
      [CUSTOMERS]: () => json(200, { items: [customer1], total: 1 }),
    })
    const { user } = renderApp('/orders/new')

    await user.type(await screen.findByLabelText('Nombre'), 'Customer')
    await user.click(await screen.findByRole('button', { name: 'Usar a Customer 1 · 555 444 5566' }))

    expect(queriesTo(CUSTOMERS).at(-1)).toEqual({ q: 'Customer', limit: '5' })
    expect(await screen.findByText('Customer 1 · 555 444 5566')).toBeInTheDocument()
    await user.click(await screen.findByRole('radio', { name: 'Brand 2 Model 2 · sin placas' }))
    await pickMoment(user, screen.getByLabelText('Entrega prometida'), '2026-12-20T10:30')
    await user.type(screen.getByLabelText('Kilometraje'), '45200')
    await user.click(choiceIn(screen.getByLabelText('Nivel de gasolina'), '3/4'))
    await user.click(screen.getByRole('button', { name: MORE_OF_RECEPTION }))
    await user.type(screen.getByLabelText('Torre'), ' T1 ')
    await user.type(screen.getByLabelText('Casilla COLOR'), 'Red')
    await user.type(screen.getByLabelText('Teléfono para avisar'), '555 000 1122')
    await user.click(choiceIn(screen.getByLabelText('Forma de pago'), 'Transferencia'))
    await user.type(screen.getByLabelText('Notas'), 'Check brakes')
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })).toBeInTheDocument()
    expect(window.location.pathname).toBe(`/orders/${order1.id}`)
    expect(callsTo(CREATE).map((call) => call.body)).toEqual([
      {
        request_id,
        customer: customer1.id,
        vehicle: vehicle2.id,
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
    expect(queriesTo(VEHICLES)).toEqual([{ customer_id: customer1.id, limit: '100' }])
  })

  it('takes the only vehicle of the customer and sends no blank field', async () => {
    const { callsTo } = stubApi({ ...receptionOf(vehicle1), ...afterCreating })
    const { user } = renderApp(NEW_FOR_CUSTOMER)

    expect(await screen.findByRole('radio', { name: 'Brand 1 Model 1 · ABC1234' })).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
    expect(callsTo(CREATE).map((call) => call.body)).toEqual([
      { request_id, customer: customer1.id, vehicle: vehicle1.id },
    ])
  })

  it('sends the reception date only when one was written', async () => {
    const { callsTo } = stubApi({ ...receptionOf(vehicle1), ...afterCreating })
    const { user } = renderApp(NEW_FOR_CUSTOMER)

    await screen.findByRole('radio', { name: 'Brand 1 Model 1 · ABC1234' })
    await user.click(screen.getByRole('button', { name: MORE_OF_RECEPTION }))
    const date = screen.getByLabelText('Ingreso')
    expect(date).toHaveTextContent('Elegir fecha y hora')
    expect(date).toHaveAccessibleDescription('Opcional. Vacía significa ahora.')
    await pickMoment(user, date, '2026-12-01T08:30')
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
    expect(callsTo(CREATE).map((call) => call.body)).toEqual([
      {
        request_id,
        customer: customer1.id,
        vehicle: vehicle1.id,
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

    await screen.findByRole('radio', { name: 'Brand 1 Model 1 · ABC1234' })
    await user.type(screen.getByLabelText('Kilometraje'), '45.2')
    await user.click(screen.getByRole('button', { name: MORE_OF_RECEPTION }))
    await user.type(screen.getByLabelText('Teléfono para avisar'), '123')
    await user.type(screen.getByLabelText('Torre'), 'T'.repeat(21))
    // A wrong field is never left out of sight.
    await user.click(screen.getByRole('button', { name: MORE_OF_RECEPTION }))
    expect(screen.queryByLabelText('Torre')).not.toBeInTheDocument()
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

  it('asks for the vehicle right there when the customer has none', async () => {
    stubApi(receptionOf())

    renderApp(NEW_FOR_CUSTOMER)

    expect(await screen.findByLabelText('Marca')).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Otro vehículo' })).not.toBeInTheDocument()
  })

  it('lets another customer be written instead of the chosen one', async () => {
    stubApi(receptionOf(vehicle1))
    const { user } = renderApp(NEW_FOR_CUSTOMER)

    await user.click(await screen.findByRole('button', { name: 'Cambiar cliente' }))

    expect(screen.getByLabelText('Nombre')).toHaveValue('')
    expect(screen.getByLabelText('Marca')).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Brand 1 Model 1 · ABC1234' })).not.toBeInTheDocument()
  })

  it('explains that the customer does not exist and asks for no vehicles', async () => {
    const { callsTo } = stubApi({
      ...staffAtReception(),
      [CUSTOMER]: () => problem(404, 'Customer not found'),
    })

    renderApp(NEW_FOR_CUSTOMER)

    expect(await screen.findByRole('alert')).toHaveTextContent('Cliente no encontrado')
    expect(callsTo(VEHICLES)).toHaveLength(0)
  })

  it('says when more customers match than the ones shown', async () => {
    stubApi({
      ...staffAtReception(),
      [CUSTOMERS]: () => json(200, { items: [customer1], total: 40 }),
    })
    const { user } = renderApp('/orders/new')

    await user.type(await screen.findByLabelText('Teléfono'), '5554')

    expect(await screen.findByText('Hay más clientes; escribe más para acotar.')).toBeInTheDocument()
  })

  it('goes back to the orders when the reception is cancelled', async () => {
    const { callsTo } = stubApi({
      ...receptionOf(vehicle1),
      'GET /api/v1/orders': () => json(200, { items: [], total: 0 }),
    })
    const { user } = renderApp(NEW_FOR_CUSTOMER)

    await user.click(await screen.findByRole('link', { name: 'Cancelar' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Órdenes' })).toBeInTheDocument()
    expect(callsTo(CREATE)).toHaveLength(0)
  })

  it('shows the reason when the vehicles or the customers cannot be read', async () => {
    stubApi({
      ...staffAtReception(),
      [CUSTOMER]: () => json(200, customer1),
      [VEHICLES]: () => problem(500, 'Internal error'),
      [CUSTOMERS]: () => problem(500, 'Internal error'),
    })

    const { user, unmount } = renderApp(NEW_FOR_CUSTOMER)
    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
    expect(screen.queryByRole('button', { name: 'Crear orden' })).not.toBeInTheDocument()
    unmount()

    renderApp('/orders/new')
    await user.type(await screen.findByLabelText('Nombre'), 'Customer')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo revisar si el cliente ya está registrado.',
    )
  })

  it('opens the new order of a customer from its page', async () => {
    stubApi(receptionOf(vehicle1))

    const { user } = renderApp(`/customers/${customer1.id}`)
    await user.click(await screen.findByRole('link', { name: 'Nueva orden' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Nueva orden' })).toBeInTheDocument()
    expect(window.location.search).toBe(`?customer=${customer1.id}`)
  })
  it('asks first how the vehicle arrives and last who owns it', async () => {
    stubApi({ ...staffAtReception(), ...noMatches })

    renderApp('/orders/new')

    await screen.findByRole('group', { name: 'Antena' })
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Vehículo',
      'Recepción',
      'Inventario del vehículo',
      'Propietario',
    ])
  })

  it('sends the inventory answered on the screen with the reception, in one request', async () => {
    const { callsTo } = stubApi({ ...staffAtReception(), ...noMatches, ...afterCreating })
    const { user } = renderApp('/orders/new')

    await typeNewCustomerAndVehicle(user)
    await user.click(
      within(await screen.findByRole('group', { name: 'Batería (MCA)' })).getByRole('radio', { name: 'Sí' }),
    )
    await user.type(screen.getByLabelText('Marca de la batería'), ' LTH ')
    await user.type(screen.getByLabelText('Otras'), 'Silla de bebé')
    await user.click(screen.getByRole('button', { name: 'Marcar No en lo que falta' }))
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
    expect(callsTo(CREATE)[0]?.body).toEqual({
      request_id,
      customer: { name: 'Guest 1', phone: '555 000 1122' },
      vehicle: { brand: 'Brand 1', model: 'Model 1' },
      inventory: [
        { concept_id: antennaConcept.id, present: false },
        { concept_id: batteryConcept.id, present: true, note: 'LTH' },
        { concept_id: otherConcept.id, note: 'Silla de bebé' },
      ],
    })
  })

  it('keeps what was captured when the page is reloaded, and sends it with the same id', async () => {
    const { callsTo } = stubApi({
      ...staffAtReception(),
      ...noMatches,
      ...afterCreating,
      [CREATE]: inOrder(
        () => Promise.reject(new TypeError('Failed to fetch')),
        () => json(201, order1),
      ),
    })
    const first = renderApp('/orders/new')
    await typeNewCustomerAndVehicle(first.user)
    await first.user.click(
      within(screen.getByRole('group', { name: 'Antena' })).getByRole('radio', { name: 'Sí' }),
    )
    await first.user.type(screen.getByLabelText('Kilometraje'), '45200')
    await first.user.click(screen.getByRole('button', { name: 'Crear orden' }))
    await screen.findByRole('alert')
    first.unmount()

    const { user } = renderApp('/orders/new')

    expect(await screen.findByText(/Se recuperó lo que llevabas capturado/)).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre')).toHaveValue(' Guest 1 ')
    expect(screen.getByLabelText('Marca')).toHaveValue('Brand 1')
    expect(screen.getByLabelText('Kilometraje')).toHaveValue('45200')
    expect(
      within(await screen.findByRole('group', { name: 'Antena' })).getByRole('radio', { name: 'Sí' }),
    ).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
    const [lost, sent] = callsTo(CREATE).map((call) => call.body)
    expect(sent).toEqual(lost)
  })

  it('forgets what was captured once the order is created', async () => {
    stubApi({ ...staffAtReception(), ...noMatches, ...afterCreating })
    const first = renderApp('/orders/new')
    await typeNewCustomerAndVehicle(first.user)
    await first.user.click(screen.getByRole('button', { name: 'Crear orden' }))
    await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
    first.unmount()

    renderApp('/orders/new')

    expect(await screen.findByLabelText('Nombre')).toHaveValue('')
    expect(screen.queryByText(/Se recuperó/)).not.toBeInTheDocument()
  })

  it('starts over, with another id, only when asked', async () => {
    const { callsTo } = stubApi({ ...staffAtReception(), ...noMatches, ...afterCreating })
    const first = renderApp('/orders/new')
    await typeNewCustomerAndVehicle(first.user)
    first.unmount()
    const { user } = renderApp('/orders/new')

    await user.click(await screen.findByRole('button', { name: 'Empezar de nuevo' }))
    expect(screen.getByLabelText('Marca')).toHaveValue('Brand 1')
    await user.click(screen.getByRole('button', { name: 'Sí, borrar todo' }))

    expect(screen.getByLabelText('Nombre')).toHaveValue('')
    expect(screen.getByLabelText('Marca')).toHaveValue('')
    expect(screen.queryByText(/Se recuperó/)).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Nombre'), 'Guest 2')
    await user.type(screen.getByLabelText('Marca'), 'Brand 2')
    await user.type(screen.getByLabelText('Modelo'), 'Model 2')
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))
    await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
    expect(callsTo(CREATE)[0]?.body).toEqual({
      request_id,
      customer: { name: 'Guest 2' },
      vehicle: { brand: 'Brand 2', model: 'Model 2' },
    })
  })

  it('keeps the vehicle written first when the owner chosen last already has vehicles', async () => {
    const { callsTo } = stubApi({
      ...receptionOf(vehicle1),
      ...afterCreating,
      [CUSTOMERS]: () => json(200, { items: [customer1], total: 1 }),
    })
    const { user } = renderApp('/orders/new')

    await user.type(await screen.findByLabelText('Marca'), 'Brand 2')
    await user.type(screen.getByLabelText('Modelo'), 'Model 2')
    await user.type(screen.getByLabelText('Nombre'), 'Customer')
    await user.click(await screen.findByRole('button', { name: 'Usar a Customer 1 · 555 444 5566' }))

    expect(await screen.findByRole('radio', { name: 'Otro vehículo' })).toBeChecked()
    expect(
      screen.getByText('Este cliente ya tiene vehículos registrados: revisa en Vehículo si es uno de ellos.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))
    await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
    expect(callsTo(CREATE)[0]?.body).toEqual({
      request_id,
      customer: customer1.id,
      vehicle: { brand: 'Brand 2', model: 'Model 2' },
    })
  })

  it('still creates the order when the catalog of the inventory cannot be read', async () => {
    const { callsTo } = stubApi({
      ...staffAtReception(),
      ...noMatches,
      ...afterCreating,
      [CATALOG]: () => problem(500, 'Internal error'),
    })
    const { user } = renderApp('/orders/new')

    await typeNewCustomerAndVehicle(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
    expect(callsTo(CREATE)[0]?.body).not.toHaveProperty('inventory')
  })

  it('names the reception anew when the draft was of another customer than the one of the address', async () => {
    const { callsTo } = stubApi({
      ...staffAtReception(),
      ...noMatches,
      ...afterCreating,
      ...receptionOf(vehicle1),
    })
    const first = renderApp('/orders/new')
    await typeNewCustomerAndVehicle(first.user)
    const drafted = readNewOrderDraft(staff1.id)?.requestId
    first.unmount()

    const { user } = renderApp(NEW_FOR_CUSTOMER)
    await user.click(await screen.findByRole('radio', { name: 'Otro vehículo' }))
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))

    await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })
    expect(callsTo(CREATE)[0]?.body).toMatchObject({ customer: customer1.id, vehicle: { brand: 'Brand 1' } })
    expect(callsTo(CREATE)[0]?.body).not.toMatchObject({ request_id: drafted })
  })
})
