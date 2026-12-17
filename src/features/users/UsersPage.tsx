import { Plus, Trash2, UserRoundPlus } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../shared/api/client.ts'
import { GENERIC_ERROR_MESSAGE, problemMessage } from '../../shared/api/problemMessage.ts'
import type { User } from '../../shared/api/types.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import {
  DataTable,
  ErrorAlert,
  ROW_ACTIONS,
  TABLE_ACTIONS_CELL,
  TABLE_CELL,
  TABLE_ROW,
} from '../../shared/ui/DataTable.tsx'
import { Pager } from '../../shared/ui/ListControls.tsx'
import { FIRST_PLACE, placeParams } from '../../shared/ui/listQuery.ts'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { Initials } from '../../shared/ui/NameTag.tsx'
import { PageHeader } from '../../shared/ui/PageHeader.tsx'
import { PanelSection } from '../../shared/ui/PanelSection.tsx'
import { ActivePill } from '../../shared/ui/Pill.tsx'
import {
  BUTTON_DANGER,
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  ERROR_TEXT,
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

export function UsersPage() {
  const [place, setPlace] = useState(FIRST_PLACE)
  const list = useLoaded(place.join(), () =>
    api.GET('/api/v1/users', { params: { query: placeParams(place) } }),
  )
  const page = list.state?.data
  const [panel, setPanel] = useState<Panel>(CLOSED)
  const [saving, setSaving] = useState(false)
  const [changeError, setChangeError] = useState<string | null>(null)
  const currentUser = useCurrentUser()
  const { updateUser } = useSession()
  // The row whose change is on its way: its actions stay disabled until the server answers.
  const busyId = saving && (panel.kind === 'edit' || panel.kind === 'delete') ? panel.user.id : null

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
    list.reload()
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
      <PageHeader
        title="Usuarios"
        description="Quienes entran al sistema y lo que puede hacer cada uno."
        action={
          panel.kind === 'closed' ? (
            <button type="button" onClick={() => open({ kind: 'create' })} className={BUTTON_PRIMARY}>
              <Plus aria-hidden="true" className="size-4" />
              Nuevo usuario
            </button>
          ) : null
        }
      />

      {panel.kind === 'create' ? (
        <PanelSection title="Nuevo usuario" Icon={UserRoundPlus}>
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
        <PanelSection key={panel.user.id} title="Eliminar usuario" Icon={Trash2}>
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

      {list.state === null ? <LoadingScreen /> : null}
      <ErrorAlert message={list.state?.error} />
      {page?.items.length ? <UsersTable users={page.items} busyId={busyId} onOpen={open} /> : null}
      {page ? <Pager place={place} page={page} outdated={list.outdated} onChange={setPlace} /> : null}
    </section>
  )
}

const HEADERS = ['Nombre', 'Correo', 'Rol', 'Activo', 'Acciones']

interface UsersTableProps {
  users: User[]
  busyId: string | null
  onOpen: (panel: Panel) => void
}

function UsersTable({ users, busyId, onOpen }: UsersTableProps) {
  return (
    <DataTable headers={HEADERS}>
      {users.map((user) => (
        <tr key={user.id} className={TABLE_ROW}>
          <td className={TABLE_CELL}>
            <span className="flex items-center gap-3">
              <Initials name={user.name} />
              {user.name}
            </span>
          </td>
          <td className={TABLE_CELL}>{user.email}</td>
          <td className={TABLE_CELL}>{roleLabel(user.role)}</td>
          <td className={TABLE_CELL}>
            <ActivePill active={user.is_active} />
          </td>
          <td className={TABLE_ACTIONS_CELL}>
            <div className={ROW_ACTIONS}>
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
    </DataTable>
  )
}
