import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Order } from '../../shared/api/types.ts'
import { choiceIn, choicesIn, chosenIn } from '../../test/choices.ts'
import { pickMoment } from '../../test/controls.ts'
import { inOrder, json, problem, stubApi } from '../../test/fakeApi.ts'
import {
  admin1,
  antennaConcept,
  batteryConcept,
  customer1,
  matsConcept,
  order1,
  otherConcept,
  staff1,
} from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'
import { formatMoment } from './orderLabels.ts'

const ORDER_PATH = `/api/v1/orders/${order1.id}`
const ORDER = `GET ${ORDER_PATH}`
const UPDATE = `PATCH ${ORDER_PATH}`
const INVENTORY = `PUT ${ORDER_PATH}/inventory`
const CATALOG = 'GET /api/v1/inventory-concepts'

const catalog = () => json(200, { items: [antennaConcept, matsConcept, otherConcept], total: 3 })

async function openOrder(order: Order, routes: Parameters<typeof stubApi>[0] = {}) {
  const api = stubApi({
    ...sessionOf(staff1),
    [ORDER]: () => json(200, order),
    [CATALOG]: catalog,
    ...routes,
  })
  const { user } = renderApp(`/orders/${order.id}`)
  await screen.findByRole('heading', { level: 1, name: `Orden G-${order.folio_number}` })
  await screen.findByRole('group', { name: 'Antena' })
  return { ...api, user }
}

const answerOf = (concept: string, answer: 'Sí' | 'No') =>
  within(screen.getByRole('group', { name: concept })).getByRole('radio', { name: answer })

describe('order detail', () => {
  it.each([admin1, staff1])('shows the reception data and the timeline to $role', async (account) => {
    stubApi({ ...sessionOf(account), [ORDER]: () => json(200, order1), [CATALOG]: catalog })

    renderApp(`/orders/${order1.id}`)

    expect(await screen.findByRole('heading', { level: 1, name: 'Orden G-12' })).toBeInTheDocument()
    const terms = screen.getAllByRole('term').map((term) => term.textContent)
    const values = screen.getAllByRole('definition').map((value) => value.textContent)
    expect(Object.fromEntries(terms.map((term, index) => [term, values[index]]))).toEqual({
      Estado: 'Recibido',
      Cliente: 'Customer 1',
      'Teléfono del cliente': '555 444 5566',
      Dirección: 'Street 1',
      'C.P.': '01000',
      RFC: 'XAXX010101000',
      Vehículo: 'Brand 1 Model 1',
      Tipo: 'Sedan',
      'Color del vehículo': 'Gray',
      Placas: 'ABC1234',
      'N.º de serie': '1HGCM82633A004352',
      'N.º de motor': 'ENG001',
      Asesor: 'Staff 1',
      Ingreso: formatMoment(order1.received_at),
      'Entrega prometida': formatMoment(order1.promised_at),
      Kilometraje: '45200 km',
      'Nivel de gasolina': '1/2',
      Torre: 'T1',
      Color: 'Red',
      'Teléfono para avisar': '555 444 5566',
      'Forma de pago': '—',
      Notas: 'Check brakes',
    })
    expect(screen.getByRole('link', { name: 'Customer 1' })).toHaveAttribute(
      'href',
      `/customers/${customer1.id}`,
    )
    expect(
      within(screen.getByRole('list', { name: 'Seguimiento' }))
        .getAllByRole('listitem')
        .map((step) => step.textContent),
    ).toEqual([`Recibido · ${formatMoment(order1.received_at)} · Staff 1`])
  })

  it('shows a dash for the reception data the order does not have', async () => {
    await openOrder({
      ...order1,
      promised_at: null,
      odometer_km: null,
      fuel_level: null,
      tower: null,
      color_tag: null,
      notify_phone: null,
      notes: null,
    })

    const values = screen.getAllByRole('definition').map((value) => value.textContent)
    expect(values.slice(-8)).toEqual(['—', '—', '—', '—', '—', '—', '—', '—'])
  })

  it.each([
    ['cash', 'Efectivo'],
    ['card', 'Tarjeta'],
    ['transfer', 'Transferencia'],
    ['other', 'Otro'],
  ] as const)('shows the payment method "%s" of the order as "%s"', async (method, label) => {
    await openOrder({ ...order1, payment_method: method })

    const terms = screen.getAllByRole('term').map((term) => term.textContent)
    const values = screen.getAllByRole('definition').map((value) => value.textContent)
    expect(values[terms.indexOf('Forma de pago')]).toBe(label)
  })

  it('explains that the order does not exist', async () => {
    stubApi({ ...sessionOf(staff1), [ORDER]: () => problem(404, 'Order not found') })

    const { user } = renderApp(`/orders/${order1.id}`)

    expect(await screen.findByRole('alert')).toHaveTextContent('Orden no encontrada')
    await user.click(screen.getByRole('link', { name: 'Volver a órdenes' }))
    expect(window.location.pathname).toBe('/orders')
  })

  it('sends only the reception data that changed and shows the saved order', async () => {
    const updated: Order = { ...order1, odometer_km: 45300, tower: null, fuel_level: '3/4' }
    const { callsTo, user } = await openOrder(order1, {
      [ORDER]: inOrder(
        () => json(200, order1),
        () => json(200, updated),
      ),
      [UPDATE]: () => json(200, updated),
    })

    await user.click(screen.getByRole('button', { name: 'Editar recepción' }))
    expect(screen.getByLabelText('Kilometraje')).toHaveValue('45200')
    expect(chosenIn(screen.getByLabelText('Nivel de gasolina'))).toBe('1/2')
    await user.clear(screen.getByLabelText('Kilometraje'))
    await user.type(screen.getByLabelText('Kilometraje'), '45300')
    await user.clear(screen.getByLabelText('Torre'))
    await user.click(choiceIn(screen.getByLabelText('Nivel de gasolina'), '3/4'))
    await pickMoment(user, screen.getByLabelText('Entrega prometida'), '2026-12-21T09:15')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('45300 km')).toBeInTheDocument()
    expect(callsTo(UPDATE).map((call) => call.body)).toEqual([
      {
        promised_at: new Date('2026-12-21T09:15').toISOString(),
        odometer_km: 45300,
        fuel_level: '3/4',
        tower: '',
      },
    ])
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument()
  })

  it('corrects the reception date, sent alone', async () => {
    const { callsTo, user } = await openOrder(order1, { [UPDATE]: () => json(200, order1) })

    await user.click(screen.getByRole('button', { name: 'Editar recepción' }))
    await pickMoment(user, screen.getByLabelText('Ingreso'), '2026-12-01T08:30')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument())
    expect(callsTo(UPDATE).map((call) => call.body)).toEqual([
      { received_at: new Date('2026-12-01T08:30').toISOString() },
    ])
  })

  it('does not send a reception date the order does not admit', async () => {
    const { callsTo, user } = await openOrder(order1)

    await user.click(screen.getByRole('button', { name: 'Editar recepción' }))
    await user.click(screen.getByLabelText('Ingreso'))
    expect(screen.queryByRole('button', { name: 'Quitar' })).not.toBeInTheDocument()
    await user.keyboard('{Escape}')

    await pickMoment(user, screen.getByLabelText('Ingreso'), `${new Date().getFullYear() + 1}-12-01T08:30`)
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent('La fecha de ingreso no puede ser futura')
    expect(callsTo(UPDATE)).toHaveLength(0)
  })

  it('clears the fuel level and the optional texts with an empty value', async () => {
    const { callsTo, user } = await openOrder(order1, { [UPDATE]: () => json(200, order1) })

    await user.click(screen.getByRole('button', { name: 'Editar recepción' }))
    await user.click(choiceIn(screen.getByLabelText('Nivel de gasolina'), 'Sin registrar'))
    await user.clear(screen.getByLabelText('Notas'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(callsTo(UPDATE).map((call) => call.body)).toEqual([{ fuel_level: '', notes: '' }])
  })

  it('sets the payment method of the order and clears it with the empty choice', async () => {
    const withCard: Order = { ...order1, payment_method: 'card' }
    const { callsTo, user } = await openOrder(order1, {
      [ORDER]: inOrder(
        () => json(200, order1),
        () => json(200, withCard),
      ),
      [UPDATE]: () => json(200, withCard),
    })

    await user.click(screen.getByRole('button', { name: 'Editar recepción' }))
    expect(choicesIn(screen.getByLabelText('Forma de pago'))).toEqual([
      'Sin registrar',
      'Efectivo',
      'Tarjeta',
      'Transferencia',
      'Otro',
    ])
    expect(chosenIn(screen.getByLabelText('Forma de pago'))).toBe('Sin registrar')
    await user.click(choiceIn(screen.getByLabelText('Forma de pago'), 'Tarjeta'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Tarjeta')).toBeInTheDocument()
    expect(callsTo(UPDATE).map((call) => call.body)).toEqual([{ payment_method: 'card' }])

    await user.click(screen.getByRole('button', { name: 'Editar recepción' }))
    expect(chosenIn(screen.getByLabelText('Forma de pago'))).toBe('Tarjeta')
    await user.click(choiceIn(screen.getByLabelText('Forma de pago'), 'Sin registrar'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(callsTo(UPDATE)).toHaveLength(2))
    expect(callsTo(UPDATE)[1]?.body).toEqual({ payment_method: '' })
  })

  it('sends nothing when the reception form is saved without changes', async () => {
    const { callsTo, user } = await openOrder(order1)

    await user.click(screen.getByRole('button', { name: 'Editar recepción' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument()
    expect(callsTo(UPDATE)).toHaveLength(0)
  })

  it('does not let the promised date or the odometer be removed once set', async () => {
    const { callsTo, user } = await openOrder(order1)

    await user.click(screen.getByRole('button', { name: 'Editar recepción' }))
    await user.click(screen.getByLabelText('Entrega prometida'))
    await user.click(screen.getByRole('button', { name: 'Quitar' }))
    await user.clear(screen.getByLabelText('Kilometraje'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([
      'La entrega prometida no se puede quitar',
      'El kilometraje no se puede quitar',
    ])
    expect(callsTo(UPDATE)).toHaveLength(0)
  })

  it('shows why a reception change was rejected and keeps the form open', async () => {
    const { user } = await openOrder(order1, {
      [UPDATE]: () => problem(409, 'A cancelled or delivered order cannot be edited'),
    })

    await user.click(screen.getByRole('button', { name: 'Editar recepción' }))
    await user.type(screen.getByLabelText('Notas'), ' again')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Una orden cancelada o entregada no se puede editar',
    )
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each(['delivered', 'cancelled'] as const)('offers no changes on a %s order', async (status) => {
    await openOrder({
      ...order1,
      status,
      inventory: [...order1.inventory, { concept_id: otherConcept.id, present: null, note: 'Roof rack' }],
    })

    expect(screen.queryByRole('button', { name: 'Editar recepción' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Guardar inventario' })).not.toBeInTheDocument()
    expect(answerOf('Antena', 'Sí')).toBeDisabled()
    expect(screen.queryByLabelText('Otras')).not.toBeInTheDocument()
    expect(screen.getByText('Otras: Roof rack')).toBeInTheDocument()
  })
})

describe('order inventory', () => {
  it('shows every concept of a column that goes on after a subsection', async () => {
    const errors = vi.spyOn(console, 'error')
    const mats = { ...matsConcept, section: 'exterior' as const }
    const others = { ...otherConcept, section: 'exterior' as const }

    await openOrder(order1, {
      [CATALOG]: () => json(200, { items: [antennaConcept, mats, others], total: 3 }),
    })

    expect(screen.getByRole('group', { name: mats.name })).toBeInTheDocument()
    expect(screen.getByLabelText('Otras')).toBeInTheDocument()
    expect(errors).not.toHaveBeenCalled()
  })

  it('groups the concepts by section and shows the stored answers', async () => {
    await openOrder(order1)

    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'Exteriores',
      'Interiores',
      'Accesorios',
    ])
    expect(screen.getByRole('heading', { level: 4, name: 'Tapetes' })).toBeInTheDocument()
    expect(answerOf('Antena', 'Sí')).toBeChecked()
    expect(answerOf('Antena', 'No')).not.toBeChecked()
    expect(answerOf('Tapetes de hule', 'Sí')).not.toBeChecked()
    expect(answerOf('Tapetes de hule', 'No')).not.toBeChecked()
    expect(screen.getByLabelText('Otras')).toHaveValue('')
  })

  it('answers No at once on every concept without an answer, and keeps the others', async () => {
    const { callsTo, user } = await openOrder(order1, { [INVENTORY]: () => json(200, order1) })
    expect(screen.getByText('1 de 2 conceptos contestados')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Marcar No en lo que falta' }))

    expect(answerOf('Antena', 'Sí')).toBeChecked()
    expect(answerOf('Tapetes de hule', 'No')).toBeChecked()
    expect(screen.getByText('2 de 2 conceptos contestados')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Marcar No en lo que falta' })).toBeDisabled()
    expect(callsTo(INVENTORY)).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Guardar inventario' }))
    await screen.findByRole('status')
    expect(callsTo(INVENTORY).map((call) => call.body)).toEqual([
      {
        items: [
          { concept_id: antennaConcept.id, present: true, note: 'Bent' },
          { concept_id: matsConcept.id, present: false },
        ],
      },
    ])
  })

  it('replaces the inventory with every answered concept and keeps the stored notes', async () => {
    const { callsTo, user } = await openOrder(order1, { [INVENTORY]: () => json(200, order1) })

    await user.click(answerOf('Antena', 'No'))
    await user.click(answerOf('Tapetes de hule', 'Sí'))
    await user.type(screen.getByLabelText('Otras'), ' Roof rack ')
    await user.click(screen.getByRole('button', { name: 'Guardar inventario' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Inventario guardado.')
    expect(callsTo(INVENTORY).map((call) => call.body)).toEqual([
      {
        items: [
          { concept_id: antennaConcept.id, present: false, note: 'Bent' },
          { concept_id: matsConcept.id, present: true },
          { concept_id: otherConcept.id, note: 'Roof rack' },
        ],
      },
    ])

    await user.click(answerOf('Antena', 'Sí'))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('takes the brand of the battery, as the MCA of the paper form asks, and keeps it with its answer', async () => {
    const { callsTo, user } = await openOrder(
      { ...order1, inventory: [{ concept_id: batteryConcept.id, present: true, note: 'LTH' }] },
      {
        [CATALOG]: () => json(200, { items: [antennaConcept, batteryConcept], total: 2 }),
        [INVENTORY]: () => json(200, order1),
      },
    )
    const brand = screen.getByLabelText('Marca de la batería')
    expect(brand).toHaveValue('LTH')

    await user.clear(brand)
    await user.type(brand, ' Bosch ')
    await user.click(screen.getByRole('button', { name: 'Guardar inventario' }))

    await screen.findByRole('status')
    expect(callsTo(INVENTORY).map((call) => call.body)).toEqual([
      { items: [{ concept_id: batteryConcept.id, present: true, note: 'Bosch' }] },
    ])
  })

  it('asks the brand of no concept but the battery', async () => {
    await openOrder(order1)

    expect(screen.queryByLabelText('Marca de la batería')).not.toBeInTheDocument()
    expect(screen.getAllByRole('textbox')).toEqual([screen.getByLabelText('Otras')])
  })

  it('leaves out the concepts with no answer', async () => {
    const { callsTo, user } = await openOrder(
      { ...order1, inventory: [] },
      { [INVENTORY]: () => json(200, order1) },
    )

    await user.click(screen.getByRole('button', { name: 'Guardar inventario' }))

    await screen.findByRole('status')
    expect(callsTo(INVENTORY).map((call) => call.body)).toEqual([{ items: [] }])
  })

  it('shows the reason when the inventory is rejected', async () => {
    const { user } = await openOrder(order1, {
      [INVENTORY]: () => problem(409, 'A cancelled or delivered order cannot be edited'),
    })

    await user.click(screen.getByRole('button', { name: 'Guardar inventario' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Una orden cancelada o entregada no se puede editar',
    )
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows the reason when the catalog cannot be read', async () => {
    stubApi({
      ...sessionOf(staff1),
      [ORDER]: () => json(200, order1),
      [CATALOG]: () => problem(500, 'Internal error'),
    })

    renderApp(`/orders/${order1.id}`)

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
    expect(screen.queryByRole('button', { name: 'Guardar inventario' })).not.toBeInTheDocument()
  })
})
