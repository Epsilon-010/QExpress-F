import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { pickMoment } from '../../test/controls.ts'
import { localMoment } from './localMoment.ts'
import { TextField } from './TextField.tsx'

function setup(initial: string, optional = true) {
  const onChange = vi.fn<(value: string) => void>()
  const onSubmit = vi.fn<() => void>()
  function Harness() {
    const [value, setValue] = useState(initial)
    return (
      <form action={onSubmit}>
        <TextField
          label="Entrega"
          type="datetime-local"
          autoComplete="off"
          optional={optional}
          value={value}
          onChange={(next) => {
            onChange(next)
            setValue(next)
          }}
        />
        <button type="submit">Guardar</button>
      </form>
    )
  }
  render(<Harness />)
  const last = () => onChange.mock.lastCall?.[0]
  return { user: userEvent.setup(), last, onSubmit, field: screen.getByLabelText('Entrega') }
}

describe('DateTimePicker', () => {
  it('takes a day of another month and a time of the afternoon', async () => {
    const { user, last, field } = setup('')

    await pickMoment(user, field, '2026-10-03T15:45')

    expect(last()).toBe('2026-10-03T15:45')
    expect(field).toHaveTextContent('3 oct 2026')
    expect(field).toHaveFocus()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps the minute of the stored time when only the day changes', async () => {
    const { user, last, field } = setup('2026-12-16T09:07')

    await user.click(field)
    expect(
      within(screen.getByRole('radiogroup', { name: 'Minutos' })).getByRole('radio', { name: '07' }),
    ).toBeChecked()
    await user.click(screen.getByRole('button', { name: /18 de diciembre/ }))

    expect(last()).toBe('2026-12-18T09:07')
  })

  it('moves over the days with the arrows, also into the next month', async () => {
    const { user, last, field } = setup('2026-12-31T09:00')

    await user.click(field)
    await user.keyboard('{ArrowRight}{ArrowDown}')
    expect(screen.getByRole('button', { name: /, 8 de enero de 2027/ })).toHaveFocus()
    await user.keyboard('{PageDown}{Enter}')

    expect(last()).toBe('2027-02-08T09:00')
  })

  it('takes the current time', async () => {
    const { user, last, field } = setup('')
    const before = localMoment(new Date())

    await user.click(field)
    await user.click(screen.getByRole('button', { name: 'Ahora' }))

    expect([before, localMoment(new Date())]).toContain(last())
  })

  it('can be emptied only when it is optional', async () => {
    const { user, last, field } = setup('2026-12-16T09:00')

    await user.click(field)
    await user.click(screen.getByRole('button', { name: 'Quitar' }))

    expect(last()).toBe('')
    expect(field).toHaveTextContent('Elegir fecha y hora')
  })

  it('closes with Escape, and Enter on an hour does not send the form', async () => {
    const { user, onSubmit, field } = setup('2026-12-16T09:00', false)

    await user.click(field)
    expect(screen.queryByRole('button', { name: 'Quitar' })).not.toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(field).toHaveFocus()

    await user.click(field)
    await user.click(
      within(screen.getByRole('radiogroup', { name: 'Hora' })).getByRole('radio', { name: '10' }),
    )
    await user.keyboard('{Enter}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
