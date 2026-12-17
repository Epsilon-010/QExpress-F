import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { choiceIn, chosenIn } from '../../test/choices.ts'
import { inOrder, json, noContent, pageOf, problem, stubApi } from '../../test/fakeApi.ts'
import { admin1, staff1 } from '../../test/fixtures.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { sessionOf } from '../../test/sessions.ts'
import type { User } from '../../shared/api/types.ts'

const STAFF_PATH = `/api/v1/users/${staff1.id}`
const staff2: User = {
  ...staff1,
  id: '33333333-3333-4333-8333-333333333333',
  name: 'Staff 2',
  email: 'staff2@example.com',
}

const listOf =
  (...users: User[]) =>
  () =>
    pageOf(users)

async function openUsers(routes: Parameters<typeof stubApi>[0]) {
  const api = stubApi({ ...sessionOf(admin1), 'GET /api/v1/users': listOf(admin1, staff1), ...routes })
  const { user } = renderApp('/users')
  await screen.findByRole('row', { name: /Admin 1/ })
  return { ...api, user }
}

const rowOf = (name: string) => within(screen.getByRole('row', { name: new RegExp(name) }))

describe('users list', () => {
  it('lists every user with name, email, role and whether it is active', async () => {
    const inactive: User = { ...staff1, is_active: false }
    const { callsTo } = await openUsers({ 'GET /api/v1/users': listOf(admin1, inactive) })

    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Nombre',
      'Correo',
      'Rol',
      'Activo',
      'Acciones',
    ])
    expect(
      rowOf('Admin 1')
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
        .slice(0, 4),
    ).toEqual(['Admin 1', 'admin1@example.com', 'Administrador', 'Sí'])
    expect(
      rowOf('Staff 1')
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
        .slice(0, 4),
    ).toEqual(['Staff 1', 'staff1@example.com', 'Personal', 'No'])
    expect(callsTo('GET /api/v1/users')).toEqual([{ method: 'GET', path: '/api/v1/users', body: undefined }])
  })

  it('reads the users in pages and stays on the page after a change', async () => {
    const { user, queriesTo } = await openUsers({
      'GET /api/v1/users': inOrder(
        () => pageOf([admin1], 26, admin1.id),
        () => pageOf([staff1], 26),
      ),
      [`PATCH ${STAFF_PATH}`]: () => json(200, staff1),
    })

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await screen.findByRole('row', { name: /Staff 1/ })
    expect(screen.getByText('Mostrando 26–26 de 26')).toBeInTheDocument()
    await user.click(rowOf('Staff 1').getByRole('button', { name: 'Editar Staff 1' }))
    await user.type(screen.getByLabelText('Nombre'), ' B')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    await expect
      .poll(() => queriesTo('GET /api/v1/users'))
      .toEqual([{ limit: '25' }, { limit: '25', cursor: admin1.id }, { limit: '25', cursor: admin1.id }])
  })

  it('says it is loading before the list arrives', async () => {
    stubApi({ ...sessionOf(admin1), 'GET /api/v1/users': () => new Promise<Response>(() => {}) })

    renderApp('/users')

    expect(await screen.findByRole('status')).toHaveTextContent('Cargando…')
  })

  it('explains a rejected list', async () => {
    stubApi({
      ...sessionOf(admin1),
      'GET /api/v1/users': () => problem(403, 'You do not have permission to do this'),
    })

    renderApp('/users')

    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permiso para hacer esto')
  })

  it('shows a generic error when the list cannot be loaded', async () => {
    stubApi({ ...sessionOf(admin1), 'GET /api/v1/users': () => new TypeError('Failed to fetch') })

    renderApp('/users')

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
  })
})

describe('create user', () => {
  it('sends the new user, closes the form and reloads the list', async () => {
    const { user, callsTo } = await openUsers({
      'GET /api/v1/users': inOrder(listOf(admin1, staff1), listOf(admin1, staff1, staff2)),
      'POST /api/v1/users': () => json(201, staff2),
    })

    await user.click(screen.getByRole('button', { name: 'Nuevo usuario' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Nuevo usuario' })).toHaveFocus()
    await user.type(screen.getByLabelText('Nombre'), ' Staff 2 ')
    await user.type(screen.getByLabelText('Correo'), 'staff2@example.com')
    await user.type(screen.getByLabelText('Contraseña'), 'password-123')
    await user.click(choiceIn(screen.getByLabelText('Rol'), 'Administrador'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('row', { name: /Staff 2/ })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Nuevo usuario' })).not.toBeInTheDocument()
    expect(callsTo('POST /api/v1/users')).toEqual([
      {
        method: 'POST',
        path: '/api/v1/users',
        body: {
          name: 'Staff 2',
          email: 'staff2@example.com',
          password: 'password-123',
          role: 'admin',
          is_active: true,
        },
      },
    ])
    expect(callsTo('GET /api/v1/users')).toHaveLength(2)
  })

  it('creates a staff user by default', async () => {
    const { user, callsTo } = await openUsers({ 'POST /api/v1/users': () => json(201, staff2) })

    await user.click(screen.getByRole('button', { name: 'Nuevo usuario' }))
    await user.type(screen.getByLabelText('Nombre'), 'Staff 2')
    await user.type(screen.getByLabelText('Correo'), 'staff2@example.com')
    await user.type(screen.getByLabelText('Contraseña'), 'password-123')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    await screen.findByRole('button', { name: 'Nuevo usuario' })
    expect(callsTo('POST /api/v1/users')[0]?.body).toMatchObject({ role: 'staff' })
  })

  it('shows each validation message next to its field and sends nothing', async () => {
    const { user, callsTo } = await openUsers({})

    await user.click(screen.getByRole('button', { name: 'Nuevo usuario' }))
    await user.type(screen.getByLabelText('Contraseña'), 'short')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.getByLabelText('Nombre')).toHaveAccessibleDescription('Escribe el nombre')
    expect(screen.getByLabelText('Nombre')).toHaveFocus()
    expect(screen.getByLabelText('Correo')).toHaveAccessibleDescription('Escribe el correo')
    expect(screen.getByLabelText('Contraseña')).toHaveAccessibleDescription(
      'La contraseña debe tener entre 10 y 128 caracteres',
    )
    expect(screen.getByLabelText('Nombre')).toBeInvalid()
    expect(screen.getAllByRole('alert')).toHaveLength(3)
    expect(callsTo('POST /api/v1/users')).toHaveLength(0)
  })

  it('keeps the form open and explains that the email is taken', async () => {
    const { user } = await openUsers({
      'POST /api/v1/users': () => problem(409, 'That email is already in use'),
    })

    await user.click(screen.getByRole('button', { name: 'Nuevo usuario' }))
    await user.type(screen.getByLabelText('Nombre'), 'Staff 2')
    await user.type(screen.getByLabelText('Correo'), 'staff1@example.com')
    await user.type(screen.getByLabelText('Contraseña'), 'password-123')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Ese correo ya está en uso')
    expect(screen.getByLabelText('Nombre')).toHaveValue('Staff 2')
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  })

  it('shows a generic error when the server cannot be reached', async () => {
    const { user } = await openUsers({ 'POST /api/v1/users': () => new TypeError('Failed to fetch') })

    await user.click(screen.getByRole('button', { name: 'Nuevo usuario' }))
    await user.type(screen.getByLabelText('Nombre'), 'Staff 2')
    await user.type(screen.getByLabelText('Correo'), 'staff2@example.com')
    await user.type(screen.getByLabelText('Contraseña'), 'password-123')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
  })

  it('disables the save button while the user is being sent', async () => {
    const { user } = await openUsers({ 'POST /api/v1/users': () => new Promise<Response>(() => {}) })

    await user.click(screen.getByRole('button', { name: 'Nuevo usuario' }))
    await user.type(screen.getByLabelText('Nombre'), 'Staff 2')
    await user.type(screen.getByLabelText('Correo'), 'staff2@example.com')
    await user.type(screen.getByLabelText('Contraseña'), 'password-123')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('button', { name: 'Guardando…' })).toBeDisabled()
  })

  it('closes the form without sending anything when cancelled', async () => {
    const { user, calls } = await openUsers({})
    const before = calls.length

    await user.click(screen.getByRole('button', { name: 'Nuevo usuario' }))
    await user.type(screen.getByLabelText('Nombre'), 'Staff 2')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByLabelText('Nombre')).not.toBeInTheDocument()
    expect(calls).toHaveLength(before)
  })
})

describe('edit user', () => {
  it('starts from the stored values and sends only what changed', async () => {
    const edited: User = { ...staff1, name: 'Staff 9', role: 'admin', is_active: false }
    const { user, callsTo } = await openUsers({
      'GET /api/v1/users': inOrder(listOf(admin1, staff1), listOf(admin1, edited)),
      [`PATCH ${STAFF_PATH}`]: () => json(200, edited),
    })

    await user.click(screen.getByRole('button', { name: 'Editar Staff 1' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Editar usuario' })).toHaveFocus()
    expect(screen.getByLabelText('Nombre')).toHaveValue('Staff 1')
    expect(screen.getByLabelText('Correo')).toHaveValue('staff1@example.com')
    expect(chosenIn(screen.getByLabelText('Rol'))).toBe('Personal')
    expect(screen.getByLabelText('Activo')).toBeChecked()
    expect(screen.getByLabelText('Nueva contraseña (opcional)')).toHaveValue('')
    await user.clear(screen.getByLabelText('Nombre'))
    await user.type(screen.getByLabelText('Nombre'), 'Staff 9')
    await user.click(choiceIn(screen.getByLabelText('Rol'), 'Administrador'))
    await user.click(screen.getByLabelText('Activo'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('row', { name: /Staff 9/ })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Editar usuario' })).not.toBeInTheDocument()
    expect(callsTo(`PATCH ${STAFF_PATH}`)).toEqual([
      { method: 'PATCH', path: STAFF_PATH, body: { name: 'Staff 9', role: 'admin', is_active: false } },
    ])
    expect(callsTo('GET /api/v1/users')).toHaveLength(2)
  })

  it('does not send the password when the field is left empty', async () => {
    const { user, callsTo } = await openUsers({ [`PATCH ${STAFF_PATH}`]: () => json(200, staff1) })

    await user.click(screen.getByRole('button', { name: 'Editar Staff 1' }))
    await user.clear(screen.getByLabelText('Correo'))
    await user.type(screen.getByLabelText('Correo'), 'staff9@example.com')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    await screen.findByRole('button', { name: 'Nuevo usuario' })
    expect(callsTo(`PATCH ${STAFF_PATH}`).map((call) => call.body)).toEqual([{ email: 'staff9@example.com' }])
  })

  it('sends a new password when one is typed', async () => {
    const { user, callsTo } = await openUsers({ [`PATCH ${STAFF_PATH}`]: () => json(200, staff1) })

    await user.click(screen.getByRole('button', { name: 'Editar Staff 1' }))
    await user.type(screen.getByLabelText('Nueva contraseña (opcional)'), 'new-password-1')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    await screen.findByRole('button', { name: 'Nuevo usuario' })
    expect(callsTo(`PATCH ${STAFF_PATH}`).map((call) => call.body)).toEqual([{ password: 'new-password-1' }])
  })

  it('rejects a new password that is too short', async () => {
    const { user, callsTo } = await openUsers({})

    await user.click(screen.getByRole('button', { name: 'Editar Staff 1' }))
    await user.type(screen.getByLabelText('Nueva contraseña (opcional)'), 'short')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.getByRole('alert')).toHaveTextContent('La contraseña debe tener entre 10 y 128 caracteres')
    expect(callsTo(`PATCH ${STAFF_PATH}`)).toHaveLength(0)
  })

  it('closes the form without a request when nothing changed', async () => {
    const { user, calls } = await openUsers({})
    const before = calls.length

    await user.click(screen.getByRole('button', { name: 'Editar Staff 1' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.queryByRole('heading', { level: 2, name: 'Editar usuario' })).not.toBeInTheDocument()
    expect(calls).toHaveLength(before)
  })

  it('explains that one active admin must remain', async () => {
    const adminPath = `/api/v1/users/${admin1.id}`
    const { user } = await openUsers({
      [`PATCH ${adminPath}`]: () => problem(409, 'There must be at least one active admin'),
    })

    await user.click(screen.getByRole('button', { name: 'Editar Admin 1' }))
    await user.click(screen.getByLabelText('Activo'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Debe existir al menos un administrador activo',
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Editar usuario' })).toBeInTheDocument()
  })

  it('shows a generic error for an answer it does not know', async () => {
    const { user } = await openUsers({ [`PATCH ${STAFF_PATH}`]: () => problem(500, 'Internal Server Error') })

    await user.click(screen.getByRole('button', { name: 'Editar Staff 1' }))
    await user.click(screen.getByLabelText('Activo'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
  })

  it('shows the new name in the header after an admin edits their own name', async () => {
    const adminPath = `/api/v1/users/${admin1.id}`
    const renamed: User = { ...admin1, name: 'Admin 9' }
    const { user } = await openUsers({
      'GET /api/v1/users': inOrder(listOf(admin1, staff1), listOf(renamed, staff1)),
      [`PATCH ${adminPath}`]: () => json(200, renamed),
    })

    await user.click(screen.getByRole('button', { name: 'Editar Admin 1' }))
    await user.clear(screen.getByLabelText('Nombre'))
    await user.type(screen.getByLabelText('Nombre'), 'Admin 9')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await within(screen.getByRole('banner')).findByText('Admin 9')).toBeInTheDocument()
    expect(within(screen.getByRole('banner')).queryByText('Admin 1')).not.toBeInTheDocument()
  })

  it('keeps the name in the header when an admin edits another user', async () => {
    const renamed: User = { ...staff1, name: 'Staff 9' }
    const { user } = await openUsers({
      'GET /api/v1/users': inOrder(listOf(admin1, staff1), listOf(admin1, renamed)),
      [`PATCH ${STAFF_PATH}`]: () => json(200, renamed),
    })

    await user.click(screen.getByRole('button', { name: 'Editar Staff 1' }))
    await user.clear(screen.getByLabelText('Nombre'))
    await user.type(screen.getByLabelText('Nombre'), 'Staff 9')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    await screen.findByRole('row', { name: /Staff 9/ })
    expect(within(screen.getByRole('banner')).getByText('Admin 1')).toBeInTheDocument()
  })

  it('disables the actions of the row being saved and leaves the other rows usable', async () => {
    const { user } = await openUsers({ [`PATCH ${STAFF_PATH}`]: () => new Promise<Response>(() => {}) })

    await user.click(screen.getByRole('button', { name: 'Editar Staff 1' }))
    expect(screen.getByRole('button', { name: 'Eliminar Staff 1' })).toBeEnabled()
    await user.click(screen.getByLabelText('Activo'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    await screen.findByRole('button', { name: 'Guardando…' })
    expect(screen.getByRole('button', { name: 'Editar Staff 1' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Eliminar Staff 1' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Editar Admin 1' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Eliminar Admin 1' })).toBeEnabled()
  })

  it('switches to another user with that user values', async () => {
    const { user } = await openUsers({})

    await user.click(screen.getByRole('button', { name: 'Editar Staff 1' }))
    await user.click(screen.getByRole('button', { name: 'Editar Admin 1' }))

    expect(screen.getByLabelText('Nombre')).toHaveValue('Admin 1')
    expect(chosenIn(screen.getByLabelText('Rol'))).toBe('Administrador')
  })
})

describe('delete user', () => {
  it('asks for confirmation before sending anything', async () => {
    const { user, callsTo } = await openUsers({ [`DELETE ${STAFF_PATH}`]: noContent })

    await user.click(screen.getByRole('button', { name: 'Eliminar Staff 1' }))

    expect(screen.getByRole('heading', { level: 2, name: 'Eliminar usuario' })).toHaveFocus()
    expect(screen.getByText('¿Eliminar a Staff 1? Esta acción no se puede deshacer.')).toBeInTheDocument()
    expect(callsTo(`DELETE ${STAFF_PATH}`)).toHaveLength(0)
  })

  it('deletes after the confirmation and reloads the list', async () => {
    const { user, callsTo } = await openUsers({
      'GET /api/v1/users': inOrder(listOf(admin1, staff1), listOf(admin1)),
      [`DELETE ${STAFF_PATH}`]: noContent,
    })

    await user.click(screen.getByRole('button', { name: 'Eliminar Staff 1' }))
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }))

    await screen.findByRole('button', { name: 'Nuevo usuario' })
    expect(screen.queryByRole('row', { name: /Staff 1/ })).not.toBeInTheDocument()
    expect(callsTo(`DELETE ${STAFF_PATH}`)).toEqual([{ method: 'DELETE', path: STAFF_PATH, body: undefined }])
    expect(callsTo('GET /api/v1/users')).toHaveLength(2)
  })

  it('keeps the user when the confirmation is cancelled', async () => {
    const { user, callsTo } = await openUsers({ [`DELETE ${STAFF_PATH}`]: noContent })

    await user.click(screen.getByRole('button', { name: 'Eliminar Staff 1' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('heading', { level: 2, name: 'Eliminar usuario' })).not.toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Staff 1/ })).toBeInTheDocument()
    expect(callsTo(`DELETE ${STAFF_PATH}`)).toHaveLength(0)
  })

  it('explains that a user with activity must be deactivated instead', async () => {
    const { user } = await openUsers({
      [`DELETE ${STAFF_PATH}`]: () => problem(409, 'This user has recorded activity; deactivate it instead'),
    })

    await user.click(screen.getByRole('button', { name: 'Eliminar Staff 1' }))
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este usuario tiene actividad registrada; desactívalo en su lugar',
    )
    expect(screen.getByRole('button', { name: 'Sí, eliminar' })).toBeEnabled()
  })

  it('explains that the user no longer exists', async () => {
    const { user } = await openUsers({ [`DELETE ${STAFF_PATH}`]: () => problem(404, 'User not found') })

    await user.click(screen.getByRole('button', { name: 'Eliminar Staff 1' }))
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario no encontrado')
  })

  it('explains that an admin cannot delete their own account', async () => {
    const adminPath = `/api/v1/users/${admin1.id}`
    const { user } = await openUsers({
      [`DELETE ${adminPath}`]: () => problem(409, 'You cannot delete your own account'),
    })

    await user.click(screen.getByRole('button', { name: 'Eliminar Admin 1' }))
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No puedes eliminar tu propia cuenta')
  })

  it('disables the actions of the row being deleted and enables them again after a failure', async () => {
    let answer: (response: Response) => void = () => {}
    const { user } = await openUsers({
      [`DELETE ${STAFF_PATH}`]: () => new Promise<Response>((resolve) => (answer = resolve)),
    })

    await user.click(screen.getByRole('button', { name: 'Eliminar Staff 1' }))
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }))

    expect(screen.getByRole('button', { name: 'Eliminar Staff 1' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Editar Staff 1' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Eliminar Admin 1' })).toBeEnabled()
    answer(problem(404, 'User not found'))
    await screen.findByRole('alert')
    expect(screen.getByRole('button', { name: 'Eliminar Staff 1' })).toBeEnabled()
  })

  it('explains that the last admin cannot be deleted', async () => {
    const adminPath = `/api/v1/users/${admin1.id}`
    const { user } = await openUsers({
      [`DELETE ${adminPath}`]: () => problem(409, 'There must be at least one active admin'),
    })

    await user.click(screen.getByRole('button', { name: 'Eliminar Admin 1' }))
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Debe existir al menos un administrador activo',
    )
  })

  it('shows a generic error when the server cannot be reached', async () => {
    const { user } = await openUsers({ [`DELETE ${STAFF_PATH}`]: () => new TypeError('Failed to fetch') })

    await user.click(screen.getByRole('button', { name: 'Eliminar Staff 1' }))
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error. Intenta de nuevo.')
  })
})
