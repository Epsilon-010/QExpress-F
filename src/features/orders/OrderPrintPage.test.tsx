import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Order } from '../../shared/api/types.ts'
import { json, problem, stubApi } from '../../test/fakeApi.ts'
import {
  admin1,
  antennaConcept,
  damageMark1,
  damageMark2,
  matsConcept,
  notification1,
  order1,
  otherConcept,
  staff1,
  workItem1,
  workItem2,
} from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'
import { printedDate, printedTime } from './orderPrintRules.ts'

const ORDER = `GET /api/v1/orders/${order1.id}`
const CATALOG = 'GET /api/v1/inventory-concepts'

const fullOrder: Order = {
  ...order1,
  payment_method: 'transfer',
  inventory: [
    { concept_id: antennaConcept.id, present: true, note: 'Bent' },
    { concept_id: matsConcept.id, present: false, note: null },
    { concept_id: otherConcept.id, present: null, note: 'Roof rack' },
  ],
  damage_marks: [damageMark1, damageMark2],
  work_items: [
    workItem1,
    workItem2,
    { ...workItem1, id: 'cancelled', description: 'Paint the door', status: 'cancelled' },
  ],
  totals: { parts_cents: 90000, labor_cents: 125050, outsourced_cents: 0, total_cents: 215050 },
  notifications: [notification1],
}

function stubOrder(order: Order, routes: Parameters<typeof stubApi>[0] = {}, account = staff1) {
  return stubApi({
    ...sessionOf(account),
    [ORDER]: () => json(200, order),
    [CATALOG]: () => json(200, { items: [antennaConcept, matsConcept, otherConcept], total: 3 }),
    ...routes,
  })
}

async function openSheet(order: Order) {
  stubOrder(order)
  const { user } = renderApp(`/orders/${order.id}/print`)
  return { user, sheet: await screen.findByRole('article', { name: 'Orden de servicio G-12' }) }
}

const rowsOf = (sheet: HTMLElement, column: string) =>
  within(within(sheet).getByRole('table', { name: column }))
    .getAllByRole('row')
    .map((row) => Array.from(row.children, (cell) => cell.textContent))

afterEach(() => vi.unstubAllEnvs())

describe('printed order', () => {
  it.each([admin1, staff1])('is reached by $role from the order', async (account) => {
    stubOrder(order1, {}, account)
    const { user } = renderApp(`/orders/${order1.id}`)

    await user.click(await screen.findByRole('link', { name: 'Imprimir orden' }))

    expect(await screen.findByRole('article', { name: 'Orden de servicio G-12' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver a la orden' })).toHaveAttribute(
      'href',
      `/orders/${order1.id}`,
    )
  })

  it('opens the print dialog of the browser', async () => {
    const print = vi.spyOn(window, 'print').mockReturnValue()
    const { user } = await openSheet(order1)

    await user.click(screen.getByRole('button', { name: 'Imprimir' }))

    expect(print).toHaveBeenCalledOnce()
  })

  it('prints the data of the workshop from the environment of the build', async () => {
    vi.stubEnv('VITE_WORKSHOP_OWNER', 'Workshop 1')
    vi.stubEnv('VITE_WORKSHOP_RFC', 'XAXX010101000')
    vi.stubEnv('VITE_WORKSHOP_STREET', 'Street 9')
    vi.stubEnv('VITE_WORKSHOP_TOWN', 'Town 9')
    vi.stubEnv('VITE_WORKSHOP_BRANCH', 'Street 10')
    vi.stubEnv('VITE_WORKSHOP_PHONES', '555 1 Y 555 2')

    const { sheet } = await openSheet(order1)

    expect(within(sheet).getByRole('region', { name: 'Taller' }).textContent).toBe(
      ['Workshop 1', 'R.F.C: XAXX010101000', 'Street 9', 'Town 9', 'SUCURSAL: Street 10']
        .concat('TEL. 555 1 Y 555 2', 'ORDEN DE SERVICIO')
        .join(''),
    )
  })

  it('leaves out the lines of the workshop that were not configured', async () => {
    for (const key of ['OWNER', 'RFC', 'STREET', 'TOWN', 'BRANCH', 'PHONES']) {
      vi.stubEnv(`VITE_WORKSHOP_${key}`, '')
    }

    const { sheet } = await openSheet(order1)

    expect(within(sheet).getByRole('region', { name: 'Taller' }).textContent).toBe('ORDEN DE SERVICIO')
  })

  it('prints every field of the customer, the vehicle and the reception', async () => {
    const { sheet } = await openSheet(order1)

    const terms = within(sheet).getAllByRole('term')
    const values = within(sheet).getAllByRole('definition')
    expect(terms.map((term, index) => [term.textContent, values[index]?.textContent])).toEqual([
      ['FOLIO', 'G-12'],
      ['TORRE', 'T1'],
      ['COLOR', 'Red'],
      ['CONSUMIDOR', 'Customer 1'],
      ['TELEFONO', '555 444 5566'],
      ['Dirección:', 'Street 1'],
      ['C.P.', '01000'],
      ['R.F.C.', 'XAXX010101000'],
      ['Modelo:', 'Model 1'],
      ['Marca:', 'Brand 1'],
      ['Tipo:', 'Sedan'],
      ['Color:', 'Gray'],
      ['Placas:', 'ABC1234'],
      ['Fecha de Ingreso:', printedDate(order1.received_at)],
      ['Hora:', printedTime(order1.received_at)],
      ['Fecha de Entrega:', printedDate(order1.promised_at)],
      ['Hora:', printedTime(order1.promised_at)],
      ['N° de Serie:', '1HGCM82633A004352'],
      ['N° de Motor:', 'ENG001'],
      ['Kms:', '45200'],
      ['Asesor:', 'Staff 1'],
      ['TOTAL: REF.', ''],
      ['TOTAL: M.O.', ''],
      ['TOTAL: T.O.T.', ''],
      ['FECHA DE NOTIFICACIÓN:', ''],
      ['NÚMERO TELEFÓNICO AL CUAL SE NOTIFICARA POR MENSAJE O LLAMADA:', '555 444 5566'],
      ['FORMA DE PAGO', ''],
    ])
  })

  it('prints the customer and the vehicle the order keeps, without asking the catalogs', async () => {
    const { calls } = stubOrder({
      ...order1,
      status: 'delivered',
      customer: { ...order1.customer, address: 'Old street 1', postal_code: null, rfc: null },
      vehicle: { ...order1.vehicle, engine_number: 'OLD001' },
    })
    renderApp(`/orders/${order1.id}/print`)
    const sheet = await screen.findByRole('article', { name: 'Orden de servicio G-12' })

    const valueOf = (term: string) => within(sheet).getByText(term).nextElementSibling?.textContent
    expect(valueOf('Dirección:')).toBe('Old street 1')
    expect(valueOf('C.P.')).toBe('')
    expect(valueOf('R.F.C.')).toBe('')
    expect(valueOf('N° de Motor:')).toBe('OLD001')
    expect(calls.filter((call) => /\/(customers|vehicles)\//.test(call.path))).toEqual([])
  })

  it('marks the inventory under SI and NO, with the fuel level and the headings of the form', async () => {
    const { sheet } = await openSheet(fullOrder)

    expect(rowsOf(sheet, 'EXTERIORES')).toEqual([
      ['SI', 'NO', 'CONCEPTO'],
      ['X', '', 'Antena: Bent'],
      ['', '', 'Litros: 1/4 1/2 3/4 1/1'],
    ])
    expect(rowsOf(sheet, 'INTERIORES')).toEqual([
      ['SI', 'NO', 'CONCEPTO'],
      ['', '', 'TAPETES'],
      ['', 'X', matsConcept.name],
    ])
    expect(rowsOf(sheet, 'ACCESORIOS')).toEqual([
      ['SI', 'NO', 'CONCEPTO'],
      ['', '', 'Otras: Roof rack'],
      // The shorter column ends with blank rows, like the form.
      ['', '', '\u00a0'],
    ])
    expect(within(sheet).getByText('1/2').tagName).toBe('STRONG')
    expect(within(sheet).getByText('1/4', { selector: 'span' })).toBeInTheDocument()
  })

  it('draws the five views with their marks and says what each mark is', async () => {
    const { sheet } = await openSheet(fullOrder)

    expect(
      within(sheet)
        .getAllByRole('figure')
        .map((figure) => figure.getAttribute('aria-label')),
    ).toEqual(['Lado derecho', 'Lado izquierdo', 'Superior', 'Frente', 'Trasera'])
    expect(within(sheet).getByRole('figure', { name: 'Lado izquierdo' })).toHaveTextContent('Marca 1: Golpe')
    expect(within(sheet).getByRole('figure', { name: 'Trasera' })).toHaveTextContent('Marca 2: Rayón')
    expect(
      within(within(sheet).getByRole('list', { name: 'Daños marcados' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['1 Golpe: Front door', '2 Rayón'])
  })

  it('prints the work that was not cancelled, its totals, the notice and the form of payment', async () => {
    const { sheet } = await openSheet(fullOrder)

    expect(
      within(within(sheet).getByRole('list', { name: 'TRABAJO SOLICITADO' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Change brake pads$1,250.50', '2 × Brake pads$900.00'])
    const valueOf = (term: string) => within(sheet).getByText(term).nextElementSibling?.textContent
    expect(valueOf('TOTAL: REF.')).toBe('$900.00')
    expect(valueOf('TOTAL: M.O.')).toBe('$1,250.50')
    expect(valueOf('TOTAL: T.O.T.')).toBe('$0.00')
    expect(valueOf('FECHA DE NOTIFICACIÓN:')).toBe(printedDate(notification1.notified_at))
    expect(valueOf('FORMA DE PAGO')).toBe('Transferencia')
  })

  it('carries the legal texts and a line for every signature', async () => {
    const { sheet } = await openSheet(order1)

    for (const text of [
      /^TODO TRABAJO TERMINADO SERA NOTIFICADO .* CARGO DE \$150 POR DÍA TRANSCURRIDO\.$/,
      /^PARA RECLAMACIONES Y QUEJAS FAVOR DE DIRIGIRSE A LA GERENCIA DEL SERVICIO$/,
      /^NO SOMOS RESPONSABLES POR PERDIDAS DE ARTÍCULOS .* CAUSADOS POR LA NATURALEZA\.$/,
      /^AUTORIZO EFECTUAR LOS TRABAJOS .* ENTERADO Y ACEPTADO$/,
      /^RECIBO A MI ENTERA SATISFACCIÓN LA UNIDAD AMPARADA EN ESTA ORDEN$/,
    ]) {
      expect(within(sheet).getByText(text)).toBeInTheDocument()
    }
    expect(within(sheet).getByText('FIRMA DEL PROVEEDOR')).toBeInTheDocument()
    expect(within(sheet).getAllByText('FIRMA DEL CONSUMIDOR ME DOY POR ENTERADO')).toHaveLength(3)
  })

  it('never prints the internal notes', async () => {
    const { sheet } = await openSheet(order1)

    expect(sheet).not.toHaveTextContent('Check brakes')
  })

  it.each([
    ['order', ORDER],
    ['catalog', CATALOG],
  ])('prints nothing when the %s cannot be read', async (_name, route) => {
    stubOrder(order1, { [route]: () => problem(404, 'Not found') })

    renderApp(`/orders/${order1.id}/print`)

    expect(await screen.findByRole('alert')).toHaveTextContent(/\S/)
    await waitFor(() => expect(screen.queryByRole('article')).not.toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Imprimir' })).not.toBeInTheDocument()
  })
})
