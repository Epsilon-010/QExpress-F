import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

/** Opens a `SelectField` and takes one of its options. */
export async function pickOption(user: UserEvent, field: HTMLElement, name: string) {
  await user.click(field)
  await user.click(await screen.findByRole('option', { name }))
}

/** The options of a `SelectField`, in order; the list is left closed. */
export async function optionsIn(user: UserEvent, field: HTMLElement) {
  await user.click(field)
  const names = screen.getAllByRole('option').map((option) => option.textContent)
  await user.keyboard('{Escape}')
  return names
}

const DAY_NAME = new Intl.DateTimeFormat('es-MX', { dateStyle: 'full' })

/** Opens a `DateTimeField` and takes a day and a time, written like `2026-12-20T10:30`. */
export async function pickMoment(user: UserEvent, field: HTMLElement, local: string) {
  const date = new Date(local)
  await user.click(field)
  const calendar = within(screen.getByRole('dialog'))
  const goToMonth = async (): Promise<void> => {
    const shown = calendar.getByRole('table').dataset['month'] ?? ''
    const wanted = local.slice(0, 7)
    if (shown === wanted) return
    await user.click(
      calendar.getByRole('button', { name: shown < wanted ? 'Mes siguiente' : 'Mes anterior' }),
    )
    await goToMonth()
  }
  await goToMonth()
  await user.click(calendar.getByRole('button', { name: DAY_NAME.format(date) }))
  const pick = (group: string, name: string) =>
    user.click(within(calendar.getByRole('radiogroup', { name: group })).getByRole('radio', { name }))
  await pick('Hora', String(date.getHours() % 12 || 12))
  await pick('Minutos', local.slice(14, 16))
  await pick('Mañana o tarde', date.getHours() < 12 ? 'a.m.' : 'p.m.')
  await user.click(calendar.getByRole('button', { name: 'Listo' }))
}
