import { within } from '@testing-library/react'

/** The names of the choices of a `ChoiceField`, found by its label, in order. */
export const choicesIn = (field: HTMLElement) =>
  within(field)
    .getAllByRole('radio')
    .map((choice) => choice.getAttribute('aria-label'))

/** The name of the choice that is taken. */
export const chosenIn = (field: HTMLElement) =>
  within(field).getByRole('radio', { checked: true }).getAttribute('aria-label')

export const choiceIn = (field: HTMLElement, name: string) => within(field).getByRole('radio', { name })
