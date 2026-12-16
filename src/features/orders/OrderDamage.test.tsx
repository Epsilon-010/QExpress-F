import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { DamageMark, Order } from '../../shared/api/types.ts'
import { choiceIn, choicesIn, chosenIn } from '../../test/choices.ts'
import { inOrder, json, noContent, problem, stubApi } from '../../test/fakeApi.ts'
import {
  antennaConcept,
  damageMark1,
  damageMark2,
  matsConcept,
  order1,
  otherConcept,
  staff1,
} from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'

const ORDER_PATH = `/api/v1/orders/${order1.id}`
const ORDER = `GET ${ORDER_PATH}`
const ADD = `POST ${ORDER_PATH}/damage-marks`
const UPDATE_1 = `PATCH ${ORDER_PATH}/damage-marks/${damageMark1.id}`
const REMOVE_2 = `DELETE ${ORDER_PATH}/damage-marks/${damageMark2.id}`
const CATALOG = 'GET /api/v1/inventory-concepts'

const VIEW_TITLES = ['Lado izquierdo', 'Lado derecho', 'Superior', 'Frente', 'Trasera']

const marked: Order = { ...order1, damage_marks: [damageMark1, damageMark2] }

const newMark: DamageMark = {
  id: 'bbbbbbb3-bbbb-4bbb-8bbb-bbbbbbbbbbb3',
  view: 'top',
  x: 0.25,
  y: 0.5,
  damage_type: 'scratch',
  note: 'Roof',
  created_at: '2026-12-14T16:12:00Z',
}

async function openOrder(order: Order, routes: Parameters<typeof stubApi>[0] = {}) {
  const api = stubApi({
    ...sessionOf(staff1),
    [ORDER]: () => json(200, order),
    [CATALOG]: () => json(200, { items: [antennaConcept, matsConcept, otherConcept], total: 3 }),
    ...routes,
  })
  const { user } = renderApp(`/orders/${order.id}`)
  await screen.findByRole('heading', { level: 1, name: `Orden G-${order.folio_number}` })
  await screen.findByRole('group', { name: 'Antena' })
  return { ...api, user }
}

const damage = () => within(screen.getByRole('region', { name: 'Daños del vehículo' }))
const viewOf = (title: string) => within(damage().getByRole('figure', { name: title }))

/** The marker with that text for screen readers on a view; its place is the style of the marker. */
const markerOf = (title: string, label: string) => viewOf(title).getByText(label).parentElement
const markers = () => damage().queryAllByText(/^Marca (nueva|\d+: )/)

/** jsdom has no layout: every view is taken as drawn 200 by 100 pixels, with its corner at (100, 50). */
function clickView(title: string, clientX: number, clientY: number) {
  const view = viewOf(title).getByRole('button', { name: `Marcar daño en ${title}` })
  vi.spyOn(view, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 50, 200, 100))
  fireEvent.click(view, { clientX, clientY, detail: 1 })
}

/** The rows of the list of marks, without the column of actions. */
const listedMarks = () =>
  damage()
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .slice(0, 4)
        .map((cell) => cell.textContent),
    )

describe('order damage diagram', () => {
  it('sits between the inventory and the requested work of the order page', async () => {
    await openOrder(marked)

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
    expect(screen.getByRole('radio', { name: 'Sí', checked: true })).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Seguimiento' })).getAllByRole('listitem')).toHaveLength(1)
  })

  it('draws the five views with the stored marks numbered and lists them', async () => {
    await openOrder(marked)

    expect(damage().getAllByRole('figure')).toEqual(
      VIEW_TITLES.map((title) => damage().getByRole('figure', { name: title })),
    )
    expect(markerOf('Lado izquierdo', 'Marca 1: Golpe')).toHaveStyle({
      left: '25%',
      top: '50%',
    })
    expect(markerOf('Lado izquierdo', 'Marca 1: Golpe')).toHaveTextContent('1')
    expect(markerOf('Trasera', 'Marca 2: Rayón')).toHaveStyle({
      left: '80%',
      top: '10%',
    })
    expect(markers()).toHaveLength(2)
    expect(listedMarks()).toEqual([
      ['1', 'Lado izquierdo', 'Golpe', 'Front door'],
      ['2', 'Trasera', 'Rayón', '—'],
    ])
  })

  it('says so when the order has no marks', async () => {
    await openOrder(order1)

    expect(damage().getByText('Sin daños marcados.')).toBeInTheDocument()
    expect(damage().queryByRole('table')).not.toBeInTheDocument()
    expect(markers()).toHaveLength(0)
    expect(damage().getAllByRole('button')).toHaveLength(5)
  })

  it('places a mark where the view was clicked and shows the stored marks again', async () => {
    const { callsTo, user } = await openOrder(order1, {
      [ORDER]: inOrder(
        () => json(200, order1),
        () => json(200, { ...order1, damage_marks: [newMark] }),
      ),
      [ADD]: () => json(201, newMark),
    })

    clickView('Superior', 150, 100)

    expect(markerOf('Superior', 'Marca nueva')).toHaveStyle({
      left: '25%',
      top: '50%',
    })
    const type = damage().getByLabelText('Tipo de daño')
    expect(chosenIn(type)).toBe('Golpe')
    expect(choicesIn(type)).toEqual(['Golpe', 'Rayón', 'Rotura', 'Faltante', 'Otro'])
    await user.click(choiceIn(type, 'Rayón'))
    await user.type(damage().getByLabelText('Nota'), ' Roof ')
    await user.click(damage().getByRole('button', { name: 'Guardar' }))

    expect(await viewOf('Superior').findByText('Marca 1: Rayón')).toBeInTheDocument()
    expect(callsTo(ADD).map((call) => call.body)).toEqual([
      { view: 'top', x: 0.25, y: 0.5, damage_type: 'scratch', note: 'Roof' },
    ])
    expect(callsTo(ORDER)).toHaveLength(2)
    expect(listedMarks()).toEqual([['1', 'Superior', 'Rayón', 'Roof']])
    expect(damage().queryByText('Marca nueva')).not.toBeInTheDocument()
    expect(damage().queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument()
  })

  it.each([
    { where: 'above and left of the view', clientX: 40, clientY: -30, x: 0, y: 0 },
    { where: 'below and right of the view', clientX: 900, clientY: 700, x: 1, y: 1 },
    { where: 'on the far corner of the view', clientX: 300, clientY: 150, x: 1, y: 1 },
  ])('keeps a click $where inside the view and sends no note when none is typed', async (click) => {
    const { callsTo, user } = await openOrder(order1, { [ADD]: () => json(201, newMark) })

    clickView('Frente', click.clientX, click.clientY)
    await user.click(damage().getByRole('button', { name: 'Guardar' }))

    expect(callsTo(ADD).map((call) => call.body)).toEqual([
      { view: 'front', x: click.x, y: click.y, damage_type: 'dent' },
    ])
  })

  it('places the mark at the centre of a view chosen with the keyboard', async () => {
    const { callsTo, user } = await openOrder(order1, { [ADD]: () => json(201, newMark) })

    viewOf('Lado derecho').getByRole('button', { name: 'Marcar daño en Lado derecho' }).focus()
    await user.keyboard('{Enter}')
    await user.click(damage().getByRole('button', { name: 'Guardar' }))

    expect(callsTo(ADD).map((call) => call.body)).toEqual([
      { view: 'right', x: 0.5, y: 0.5, damage_type: 'dent' },
    ])
  })

  it('moves the pending mark to the last point clicked and keeps what was typed', async () => {
    const { user } = await openOrder(order1)

    clickView('Superior', 150, 100)
    await user.type(damage().getByLabelText('Nota'), 'Roof')
    clickView('Trasera', 200, 75)

    expect(markers()).toHaveLength(1)
    expect(markerOf('Trasera', 'Marca nueva')).toHaveStyle({
      left: '50%',
      top: '25%',
    })
    expect(damage().getByLabelText('Nota')).toHaveValue('Roof')
  })

  it('discards the pending mark on cancel', async () => {
    const { callsTo, user } = await openOrder(order1)

    clickView('Superior', 150, 100)
    await user.click(damage().getByRole('button', { name: 'Cancelar' }))

    expect(markers()).toHaveLength(0)
    expect(damage().queryByLabelText('Tipo de daño')).not.toBeInTheDocument()
    expect(callsTo(ADD)).toHaveLength(0)
  })

  it('does not send a note longer than the backend takes', async () => {
    const { callsTo, user } = await openOrder(order1)

    clickView('Superior', 150, 100)
    fireEvent.change(damage().getByLabelText('Nota'), { target: { value: 'n'.repeat(201) } })
    await user.click(damage().getByRole('button', { name: 'Guardar' }))

    expect(damage().getByRole('alert')).toHaveTextContent('No puede tener más de 200 caracteres')
    expect(callsTo(ADD)).toHaveLength(0)
  })

  it('sends only the type when only the type of a mark changed', async () => {
    const updated: DamageMark = { ...damageMark1, damage_type: 'crack' }
    const { callsTo, user } = await openOrder(marked, {
      [ORDER]: inOrder(
        () => json(200, marked),
        () => json(200, { ...marked, damage_marks: [updated, damageMark2] }),
      ),
      [UPDATE_1]: () => json(200, updated),
    })

    await user.click(damage().getByRole('button', { name: 'Editar marca 1' }))
    expect(chosenIn(damage().getByLabelText('Tipo de daño'))).toBe('Golpe')
    expect(damage().getByLabelText('Nota')).toHaveValue('Front door')
    await user.click(choiceIn(damage().getByLabelText('Tipo de daño'), 'Rotura'))
    await user.click(damage().getByRole('button', { name: 'Guardar' }))

    expect(await viewOf('Lado izquierdo').findByText('Marca 1: Rotura')).toBeInTheDocument()
    expect(callsTo(UPDATE_1).map((call) => call.body)).toEqual([{ damage_type: 'crack' }])
    expect(listedMarks()[0]).toEqual(['1', 'Lado izquierdo', 'Rotura', 'Front door'])
    expect(damage().queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument()
  })

  it('sends only the note when only the note of a mark changed, empty to clear it', async () => {
    const { callsTo, user } = await openOrder(marked, { [UPDATE_1]: () => json(200, damageMark1) })

    await user.click(damage().getByRole('button', { name: 'Editar marca 1' }))
    await user.clear(damage().getByLabelText('Nota'))
    await user.click(damage().getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(damage().queryByLabelText('Nota')).not.toBeInTheDocument())
    await user.click(damage().getByRole('button', { name: 'Editar marca 1' }))
    await user.type(damage().getByLabelText('Nota'), ' and mirror')
    await user.click(damage().getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(damage().queryByLabelText('Nota')).not.toBeInTheDocument())
    expect(callsTo(UPDATE_1).map((call) => call.body)).toEqual([
      { note: '' },
      { note: 'Front door and mirror' },
    ])
  })

  it('sends nothing when a mark is saved without changes', async () => {
    const { callsTo, user } = await openOrder(marked)

    await user.click(damage().getByRole('button', { name: 'Editar marca 1' }))
    await user.click(damage().getByRole('button', { name: 'Guardar' }))

    expect(damage().queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument()
    expect(callsTo(UPDATE_1)).toHaveLength(0)
    expect(callsTo(ORDER)).toHaveLength(1)
  })

  it('leaves a mark as it was when its edit is cancelled', async () => {
    const { callsTo, user } = await openOrder(marked)

    await user.click(damage().getByRole('button', { name: 'Editar marca 1' }))
    await user.click(choiceIn(damage().getByLabelText('Tipo de daño'), 'Otro'))
    await user.click(damage().getByRole('button', { name: 'Cancelar' }))

    expect(damage().queryByLabelText('Tipo de daño')).not.toBeInTheDocument()
    expect(callsTo(UPDATE_1)).toHaveLength(0)
    expect(listedMarks()[0]).toEqual(['1', 'Lado izquierdo', 'Golpe', 'Front door'])
  })

  it('removes a mark without asking and shows the marks that are left', async () => {
    const { callsTo, user } = await openOrder(marked, {
      [ORDER]: inOrder(
        () => json(200, marked),
        () => json(200, { ...marked, damage_marks: [damageMark1] }),
      ),
      [REMOVE_2]: () => noContent(),
    })

    await user.click(damage().getByRole('button', { name: 'Quitar marca 2' }))

    await waitFor(() => expect(listedMarks()).toEqual([['1', 'Lado izquierdo', 'Golpe', 'Front door']]))
    expect(callsTo(REMOVE_2).map((call) => call.body)).toEqual([undefined])
    expect(markers()).toHaveLength(1)
  })

  it('shows why a new mark was rejected and keeps it pending', async () => {
    const { user } = await openOrder(marked, {
      [ADD]: () => problem(409, 'This order already has the most damage marks allowed'),
    })

    clickView('Superior', 150, 100)
    await user.click(damage().getByRole('button', { name: 'Guardar' }))

    expect(await damage().findByRole('alert')).toHaveTextContent(
      'Esta orden ya tiene el máximo de marcas de daño',
    )
    expect(markerOf('Superior', 'Marca nueva')).toBeInTheDocument()

    await user.click(damage().getByRole('button', { name: 'Cancelar' }))
    expect(damage().queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows why a mark change was rejected, keeps its form open and reads nothing again', async () => {
    const { callsTo, user } = await openOrder(marked, {
      [UPDATE_1]: () => problem(404, 'Damage mark not found'),
    })

    await user.click(damage().getByRole('button', { name: 'Editar marca 1' }))
    await user.click(choiceIn(damage().getByLabelText('Tipo de daño'), 'Rotura'))
    await user.click(damage().getByRole('button', { name: 'Guardar' }))

    expect(await damage().findByRole('alert')).toHaveTextContent('Marca de daño no encontrada')
    expect(chosenIn(damage().getByLabelText('Tipo de daño'))).toBe('Rotura')
    expect(callsTo(ORDER)).toHaveLength(1)
  })

  it('shows why a mark could not be removed', async () => {
    const { callsTo, user } = await openOrder(marked, {
      [REMOVE_2]: () => problem(404, 'Damage mark not found'),
    })

    await user.click(damage().getByRole('button', { name: 'Quitar marca 2' }))

    expect(await damage().findByRole('alert')).toHaveTextContent('Marca de daño no encontrada')
    expect(callsTo(ORDER)).toHaveLength(1)
  })

  it.each(['delivered', 'cancelled'] as const)('only shows the marks of a %s order', async (status) => {
    await openOrder({ ...marked, status })

    expect(damage().queryByRole('button')).not.toBeInTheDocument()
    expect(markers()).toHaveLength(2)
    expect(
      damage()
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['N.º', 'Vista', 'Daño', 'Nota'])
    expect(listedMarks()).toEqual([
      ['1', 'Lado izquierdo', 'Golpe', 'Front door'],
      ['2', 'Trasera', 'Rayón', '—'],
    ])
  })
})
