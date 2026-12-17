import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Customer } from '../../shared/api/types.ts'
import { inOrder, json, problem, stubApi } from '../../test/fakeApi.ts'
import { admin1, customer1, staff1 } from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'

const LIST = 'GET /api/v1/customers'
const CREATE = 'POST /api/v1/customers'
const CUSTOMER_PATH = `/api/v1/customers/${customer1.id}`
const UPDATE = `PATCH ${CUSTOMER_PATH}`

const customer2: Customer = {
  id: '99999999-9999-4999-8999-999999999999',
  name: 'Customer 2',
  phone: '555 777 8899',
  address: null,
  postal_code: null,
  rfc: null,
  created_at: '2026-12-14T15:00:00Z',
}

const pageOf =
  (total: number, ...items: Customer[]) =>
  () =>
    json(200, {
      items,
      total,
      next_cursor: total > items.length ? (items.at(-1)?.id ?? null) : null,
    })

async function openCustomers(routes: Parameters<typeof stubApi>[0]) {
  const api = stubApi({ ...sessionOf(staff1), [LIST]: pageOf(2, customer1, customer2), ...routes })
  const { user } = renderApp('/customers')
  await screen.findByRole('heading', { level: 1, name: 'Clientes' })
  await screen.findByRole('table')
  return { ...api, user }
}

const rowOf = (name: string) => within(screen.getByRole('row', { name: new RegExp(name) }))

async function fillNewCustomer(user: Awaited<ReturnType<typeof openCustomers>>['user']) {
  await user.click(screen.getByRole('button', { name: 'Nuevo cliente' }))
  await user.type(screen.getByLabelText('Nombre'), 'Customer 3')
  await user.type(screen.getByLabelText('Teléfono'), '555 000 1122')
}

describe('customers list', () => {
  it('lists the first page with name, phone and RFC, the total and a link to each customer', async () => {
    const { queriesTo } = await openCustomers({})

    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Nombre',
      'Teléfono',
      'RFC',
      'Acciones',
    ])
    expect(
      rowOf('Customer 1')
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
        .slice(0, 3),
    ).toEqual(['Customer 1', '555 444 5566', 'XAXX010101000'])
    expect(rowOf('Customer 2').getAllByRole('cell')[2]).toHaveTextContent('—')
    expect(screen.getByRole('link', { name: 'Customer 1' })).toHaveAttribute(
      'href',
      `/customers/${customer1.id}`,
    )
    expect(screen.getByText('Mostrando 1–2 de 2')).toBeInTheDocument()
    expect(queriesTo(LIST)).toEqual([{ limit: '25' }])
  })

  it('searches from the first page with the text typed in the search box', async () => {
    const { user, queriesTo } = await openCustomers({
      [LIST]: inOrder(pageOf(2, customer1, customer2), pageOf(1, customer2)),
    })

    await user.type(screen.getByLabelText('Buscar clientes'), ' Customer 2 ')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    expect(await screen.findByText('Mostrando 1–1 de 1')).toBeInTheDocument()
    expect(screen.queryByRole('row', { name: /Customer 1/ })).not.toBeInTheDocument()
    expect(queriesTo(LIST)).toEqual([{ limit: '25' }, { q: 'Customer 2', limit: '25' }])
  })

  it('moves between pages and keeps the search text', async () => {
    const { user, queriesTo } = await openCustomers({
      [LIST]: inOrder(
        pageOf(60, customer1),
        pageOf(60, customer1),
        pageOf(60, customer2),
        pageOf(60, customer1),
      ),
    })
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled()

    await user.type(screen.getByLabelText('Buscar clientes'), 'Customer')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))
    await expect.poll(() => queriesTo(LIST)).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))

    expect(await screen.findByText('Mostrando 26–26 de 60')).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Customer 2/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Anterior' }))
    expect(await screen.findByText('Mostrando 1–1 de 60')).toBeInTheDocument()
    expect(queriesTo(LIST).slice(1)).toEqual([
      { q: 'Customer', limit: '25' },
      { q: 'Customer', limit: '25', cursor: customer1.id },
      { q: 'Customer', limit: '25' },
    ])
  })

  it('does not offer a next page on the last one', async () => {
    await openCustomers({})

    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled()
  })

  it('says so when nothing matches', async () => {
    stubApi({ ...sessionOf(staff1), [LIST]: pageOf(0) })

    renderApp('/customers')

    expect(await screen.findByText('No hay clientes para mostrar.')).toBeInTheDocument()
    expect(screen.getByText('Sin resultados')).toBeInTheDocument()
  })

  it('explains a list that could not be loaded', async () => {
    stubApi({ ...sessionOf(staff1), [LIST]: () => problem(500, 'Internal Server Error') })

    renderApp('/customers')

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
  })

  it.each([admin1, staff1])('is reachable from the navigation for $role', async (account) => {
    stubApi({ ...sessionOf(account), [LIST]: pageOf(1, customer1) })

    const { user } = renderApp('/')
    await user.click(await screen.findByRole('link', { name: 'Clientes' }))

    expect(await screen.findByRole('row', { name: /Customer 1/ })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/customers')
  })
})

describe('create customer', () => {
  it('sends the new customer without its blank fields, closes the form and reloads the list', async () => {
    const { user, callsTo } = await openCustomers({ [CREATE]: () => json(201, customer2) })

    await fillNewCustomer(user)
    await user.type(screen.getByLabelText('Código postal'), '01000')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    await expect
      .poll(() => screen.queryByRole('heading', { level: 2, name: 'Nuevo cliente' }))
      .not.toBeInTheDocument()
    expect(callsTo(CREATE)).toEqual([
      {
        method: 'POST',
        path: '/api/v1/customers',
        body: { name: 'Customer 3', phone: '555 000 1122', postal_code: '01000' },
      },
    ])
    await expect.poll(() => callsTo(LIST)).toHaveLength(2)
  })

  it('registers a customer with only a name and lists it without phone', async () => {
    const nameOnly: Customer = { ...customer1, name: 'Guest 1', phone: null, rfc: null }
    const { user, callsTo } = await openCustomers({
      [LIST]: inOrder(pageOf(1, customer2), pageOf(2, customer2, nameOnly)),
      [CREATE]: () => json(201, nameOnly),
    })

    await user.click(screen.getByRole('button', { name: 'Nuevo cliente' }))
    await user.type(screen.getByLabelText('Nombre'), 'Guest 1')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    const row = (await screen.findByRole('link', { name: 'Guest 1' })).closest('tr')
    expect(row).toHaveTextContent('—')
    expect(callsTo(CREATE)[0]?.body).toEqual({ name: 'Guest 1' })
  })

  it('shows each validation message next to its field and sends nothing', async () => {
    const { user, callsTo } = await openCustomers({})

    await user.click(screen.getByRole('button', { name: 'Nuevo cliente' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Nuevo cliente' })).toHaveFocus()
    await user.type(screen.getByLabelText('Teléfono'), '12345')
    await user.type(screen.getByLabelText('Código postal'), '123')
    await user.type(screen.getByLabelText('RFC'), 'ABC')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.getByLabelText('Nombre')).toHaveAccessibleDescription('Escribe el nombre')
    expect(screen.getByLabelText('Nombre')).toHaveFocus()
    expect(screen.getByLabelText('Teléfono')).toHaveAccessibleDescription(
      'Opcional. El teléfono debe tener al menos 7 dígitos y no más de 20 caracteres',
    )
    expect(screen.getByLabelText('Código postal')).toHaveAccessibleDescription(
      'Opcional. El código postal debe tener 5 dígitos',
    )
    expect(screen.getByLabelText('RFC')).toHaveAccessibleDescription(
      'Opcional. El RFC debe tener 12 o 13 letras o números, sin espacios ni guiones',
    )
    expect(callsTo(CREATE)).toHaveLength(0)
  })

  it('keeps the form open and shows an error when the server rejects the customer', async () => {
    const { user } = await openCustomers({ [CREATE]: () => problem(422, 'Invalid input') })

    await fillNewCustomer(user)
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
    expect(screen.getByLabelText('Nombre')).toHaveValue('Customer 3')
  })
})

describe('edit customer', () => {
  it('starts from the stored values and sends only what changed, clearing an emptied field', async () => {
    const edited: Customer = { ...customer1, phone: '555 999 0000', rfc: null }
    const { user, callsTo } = await openCustomers({
      [LIST]: inOrder(pageOf(1, customer1), pageOf(1, edited)),
      [UPDATE]: () => json(200, edited),
    })

    await user.click(screen.getByRole('button', { name: 'Editar Customer 1' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Editar cliente' })).toHaveFocus()
    expect(screen.getByLabelText('Nombre')).toHaveValue('Customer 1')
    expect(screen.getByLabelText('Dirección')).toHaveValue('Street 1')
    expect(screen.getByLabelText('Código postal')).toHaveValue('01000')
    await user.clear(screen.getByLabelText('Teléfono'))
    await user.type(screen.getByLabelText('Teléfono'), '555 999 0000')
    await user.clear(screen.getByLabelText('RFC'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('cell', { name: '555 999 0000' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Editar cliente' })).not.toBeInTheDocument()
    expect(callsTo(UPDATE)).toEqual([
      { method: 'PATCH', path: CUSTOMER_PATH, body: { phone: '555 999 0000', rfc: '' } },
    ])
  })

  it('closes the form without a request when nothing changed', async () => {
    const { user, callsTo } = await openCustomers({})

    await user.click(screen.getByRole('button', { name: 'Editar Customer 1' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.queryByRole('heading', { level: 2, name: 'Editar cliente' })).not.toBeInTheDocument()
    expect(callsTo(UPDATE)).toHaveLength(0)
  })

  it('explains that the customer no longer exists and keeps its row usable', async () => {
    const { user } = await openCustomers({ [UPDATE]: () => problem(404, 'Customer not found') })

    await user.click(screen.getByRole('button', { name: 'Editar Customer 1' }))
    await user.type(screen.getByLabelText('Nombre'), ' B')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Cliente no encontrado')
    expect(screen.getByRole('button', { name: 'Editar Customer 1' })).toBeEnabled()
  })

  it('disables the actions of the row being saved', async () => {
    const { user } = await openCustomers({ [UPDATE]: () => new Promise<Response>(() => {}) })

    await user.click(screen.getByRole('button', { name: 'Editar Customer 1' }))
    await user.type(screen.getByLabelText('Nombre'), ' B')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('button', { name: 'Guardando…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Editar Customer 1' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Editar Customer 2' })).toBeEnabled()
  })
})
