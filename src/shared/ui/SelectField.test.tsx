import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { SelectField } from './SelectField.tsx'

const OPTIONS = [
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'all', label: 'Todos' },
]

function setup() {
  const onChange = vi.fn<(value: string) => void>()
  function Harness() {
    const [value, setValue] = useState('active')
    return (
      <>
        <SelectField
          label="Mostrar"
          value={value}
          options={OPTIONS}
          onChange={(next) => {
            onChange(next)
            setValue(next)
          }}
        />
        <button type="button">Otro</button>
      </>
    )
  }
  render(<Harness />)
  return { user: userEvent.setup(), onChange, field: screen.getByRole('combobox', { name: 'Mostrar' }) }
}

const active = (field: HTMLElement) =>
  document.getElementById(field.getAttribute('aria-activedescendant') ?? '')?.textContent

describe('SelectField', () => {
  it('opens its list, marks the chosen option and takes another one', async () => {
    const { user, onChange, field } = setup()

    await user.click(field)
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Activos',
      'Inactivos',
      'Todos',
    ])
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Activos')
    await user.click(screen.getByRole('option', { name: 'Inactivos' }))

    expect(onChange.mock.calls).toEqual([['inactive']])
    expect(field).toHaveTextContent('Inactivos')
    expect(field).toHaveFocus()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('works with the keyboard alone', async () => {
    const { user, onChange, field } = setup()

    await user.tab()
    await user.keyboard('{ArrowDown}')
    expect(field).toHaveAttribute('aria-expanded', 'true')
    expect(active(field)).toBe('Activos')
    await user.keyboard('{End}')
    expect(active(field)).toBe('Todos')
    await user.keyboard('{ArrowDown}{ArrowUp}')
    expect(active(field)).toBe('Inactivos')
    await user.keyboard('{Home}t')
    expect(active(field)).toBe('Todos')
    await user.keyboard('{Enter}')

    expect(onChange.mock.calls).toEqual([['all']])
    expect(field).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes without a change with Escape, by going elsewhere or on the same option', async () => {
    const { user, onChange, field } = setup()

    await user.click(field)
    await user.keyboard('{ArrowDown}{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    await user.click(field)
    await user.click(screen.getByRole('button', { name: 'Otro' }))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    await user.click(field)
    await user.click(screen.getByRole('option', { name: 'Activos' }))
    expect(onChange).not.toHaveBeenCalled()
  })
})
