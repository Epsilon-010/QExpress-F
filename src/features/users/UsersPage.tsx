import { useEffect, useState } from 'react'
import { api } from '../../shared/api/client.ts'
import { GENERIC_ERROR_MESSAGE, problemMessage } from '../../shared/api/problemMessage.ts'
import type { User } from '../../shared/api/types.ts'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import {
  BUTTON_DANGER,
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  ERROR_TEXT,
  PAGE_TITLE,
  PANEL,
  ROW_BUTTON,
  ROW_BUTTON_DANGER,
} from '../../shared/ui/styles.ts'
import { roleLabel } from '../auth/roleLabels.ts'
import { useCurrentUser } from '../auth/useCurrentUser.ts'
import { useSession } from '../auth/useSession.ts'
import { UserForm } from './UserForm.tsx'
import { EMPTY_USER_FORM, type UserFormValues, userChanges, userFormValues } from './userFormRules.ts'

type Panel =
  { kind: 'closed' } | { kind: 'create' } | { kind: 'edit'; user: User } | { kind: 'delete'; user: User }

const CLOSED: Panel = { kind: 'closed' }

/** The answer of a request that changes users: only whether it worked and why not. */
type ChangeAnswer = Promise<{ response: Response; error?: unknown }>

/** The list as the server last answered it: the users, or the reason it could not be read. */
type UsersList = { users: User[]; error: null } | { users: null; error: string }

async function fetchUsers(): Promise<UsersList> {
  try {
    const { data, error } = await api.GET('/api/v1/users')
    return data ? { users: data, error: null } : { users: null, error: problemMessage(error) }
  } catch {
    return { users: null, error: GENERIC_ERROR_MESSAGE }
  }
}

export function UsersPage() {
  const [list, setList] = useState<UsersList | null>(null)
  const [panel, setPanel] = useState<Panel>(CLOSED)
  const [saving, setSaving] = useState(false)
  const [changeError, setChangeError] = useState<string | null>(null)
  const currentUser = useCurrentUser()
  const { updateUser } = useSession()
  // The row whose change is on its way: its actions stay disabled until the server answers.
  const busyId = saving && (panel.kind === 'edit' || panel.kind === 'delete') ? panel.user.id : null

  useEffect(() => {
    let active = true
    void fetchUsers().then((next) => {
      if (active) setList(next)
    })
    return () => {
      active = false
    }
  }, [])

  function open(next: Panel) {
    setChangeError(null)
    setPanel(next)
  }

  /** Sends one change; on success closes the panel and reloads the list, otherwise shows why it failed. */
  async function change(request: () => ChangeAnswer) {
    setSaving(true)
    setChangeError(null)
    let failure: string | null = null
    try {
      const { response, error } = await request()
      if (!response.ok) failure = problemMessage(error)
    } catch {
      failure = GENERIC_ERROR_MESSAGE
    }
    setSaving(false)
    if (failure) {
      setChangeError(failure)
      return
    }
    setPanel(CLOSED)
    setList(await fetchUsers())
  }

  function create(values: UserFormValues) {
    void change(() =>
      api.POST('/api/v1/users', {
        body: {
          name: values.name.trim(),
          email: values.email.trim(),
          password: values.password,
          role: values.role,
          is_active: true,
        },
      }),
    )
  }

  function update(user: User, values: UserFormValues) {
    const changes = userChanges(user, values)
    if (Object.keys(changes).length === 0) {
      setPanel(CLOSED)
      return
    }
    void change(async () => {
      const answer = await api.PATCH('/api/v1/users/{user_id}', {
        params: { path: { user_id: user.id } },
        body: changes,
      })
      // The header shows the signed-in user, so it must follow an admin who edits their own data.
      if (answer.data?.id === currentUser.id) updateUser(answer.data)
      return answer
    })
  }

  function remove(user: User) {
    void change(() => api.DELETE('/api/v1/users/{user_id}', { params: { path: { user_id: user.id } } }))
  }

  const changeAlert = changeError ? (
    <p role="alert" className={ERROR_TEXT}>
      {changeError}
    </p>
  ) : null

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className={PAGE_TITLE}>Usuarios</h1>
        {panel.kind === 'closed' ? (
          <button type="button" onClick={() => open({ kind: 'create' })} className={BUTTON_PRIMARY}>
            Nuevo usuario
          </button>
        ) : null}
      </div>

      {panel.kind === 'create' ? (
        <PanelSection title="Nuevo usuario">
          <UserForm
            mode="create"
            initialValues={EMPTY_USER_FORM}
            saving={saving}
            onSubmit={create}
            onCancel={() => open(CLOSED)}
          />
          {changeAlert}
        </PanelSection>
      ) : null}

      {panel.kind === 'edit' ? (
        <PanelSection key={panel.user.id} title="Editar usuario">
          <UserForm
            mode="edit"
            initialValues={userFormValues(panel.user)}
            saving={saving}
            onSubmit={(values) => update(panel.user, values)}
            onCancel={() => open(CLOSED)}
          />
          {changeAlert}
        </PanelSection>
      ) : null}

      {panel.kind === 'delete' ? (
        <PanelSection key={panel.user.id} title="Eliminar usuario">
          <p>¿Eliminar a {panel.user.name}? Esta acción no se puede deshacer.</p>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => remove(panel.user)}
              className={BUTTON_DANGER}
            >
              Sí, eliminar
            </button>
            <button type="button" onClick={() => open(CLOSED)} className={BUTTON_SECONDARY}>
              Cancelar
            </button>
          </div>
          {changeAlert}
        </PanelSection>
      ) : null}

      {list === null ? <LoadingScreen /> : null}
      {list?.error ? (
        <p role="alert" className={ERROR_TEXT}>
          {list.error}
        </p>
      ) : null}
      {list?.users ? <UsersTable users={list.users} busyId={busyId} onOpen={open} /> : null}
    </section>
  )
}

interface UsersTableProps {
  users: User[]
  busyId: string | null
  onOpen: (panel: Panel) => void
}

function UsersTable({ users, busyId, onOpen }: UsersTableProps) {
  return (
    <div className={`${PANEL} overflow-x-auto`}>
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-ink-muted">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">
              Nombre
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Correo
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Rol
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Activo
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Acciones
            </th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id} className="border-b border-line last:border-b-0">
              <td className="px-4 py-2">{user.name}</td>
              <td className="px-4 py-2">{user.email}</td>
              <td className="px-4 py-2">{roleLabel(user.role)}</td>
              <td className="px-4 py-2">{user.is_active ? 'Sí' : 'No'}</td>
              <td className="px-4 py-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-label={`Editar ${user.name}`}
                    disabled={user.id === busyId}
                    onClick={() => onOpen({ kind: 'edit', user })}
                    className={ROW_BUTTON}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    aria-label={`Eliminar ${user.name}`}
                    disabled={user.id === busyId}
                    onClick={() => onOpen({ kind: 'delete', user })}
                    className={ROW_BUTTON_DANGER}
                  >
                    Eliminar
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
