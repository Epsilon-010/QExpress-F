import { fc, test } from '@fast-check/vitest'
import { describe, expect, it } from 'vitest'
import { workItem1, workItem2, worker1 } from '../../test/fixtures.ts'
import {
  formatCents,
  kindLabel,
  NEW_WORK_ITEM_FORM,
  newWorkItemBody,
  parsePrice,
  priceText,
  validateCancelForm,
  validateWorkItemForm,
  workItemChanges,
  workItemFields,
  workItemFormValues,
  workStatusLabel,
  type WorkItemFormValues,
} from './workItemRules.ts'

const MAX_CENTS = 99_999_999
const cents = fc.integer({ min: 0, max: MAX_CENTS })

const valid: WorkItemFormValues = {
  kind: 'labor',
  description: 'Change brake pads',
  quantity: '1',
  unit_price: '1250.50',
  worker_id: '',
}

describe('money', () => {
  it.each([
    [0, '$0.00'],
    [7, '$0.07'],
    [125050, '$1,250.50'],
    [MAX_CENTS, '$999,999.99'],
  ])('formats %i cents as Mexican pesos', (amount, text) => {
    expect(formatCents(amount)).toBe(text)
  })

  it.each([
    [0, '0.00'],
    [7, '0.07'],
    [125050, '1250.50'],
    [MAX_CENTS, '999999.99'],
  ])('writes %i cents as the text of the form', (amount, text) => {
    expect(priceText(amount)).toBe(text)
  })

  test.prop([cents])('reads back the cents it wrote as form text', (amount) => {
    expect(parsePrice(priceText(amount))).toBe(amount)
  })

  test.prop([fc.integer({ min: 0, max: 999_999 }), fc.integer({ min: 0, max: 9 })])(
    'takes one decimal as tenths of a peso',
    (pesos, tenths) => {
      expect(parsePrice(`${pesos}.${tenths}`)).toBe(pesos * 100 + tenths * 10)
    },
  )

  test.prop([fc.integer({ min: 0, max: 999_999 })])('takes whole pesos', (pesos) => {
    expect(parsePrice(String(pesos))).toBe(pesos * 100)
  })

  it.each([
    ['19.99', 1999],
    ['0.29', 29],
    ['1.15', 115],
    ['4.35', 435],
    ['0001.50', 150],
  ])('converts "%s" without floating point error', (text, amount) => {
    expect(parsePrice(text)).toBe(amount)
  })

  it.each(['', ' ', '1250.', '.50', '12.345', '-1', '+1', '1,250.50', '1e3', '$10', '10 pesos', '1.2.3'])(
    'does not take "%s" as a price',
    (text) => {
      expect(parsePrice(text)).toBeNull()
    },
  )

  it.each(['1000000', '1000000.00', '999999999999999999999'])(
    'does not take "%s", more than the backend stores',
    (text) => {
      expect(parsePrice(text)).toBeNull()
    },
  )
})

describe('labels', () => {
  it('names every kind and status as the staff reads them', () => {
    expect((['labor', 'part', 'outsourced'] as const).map(kindLabel)).toEqual([
      'Mano de obra',
      'Refacción',
      'Otro taller',
    ])
    expect((['pending', 'in_progress', 'done', 'cancelled'] as const).map(workStatusLabel)).toEqual([
      'Pendiente',
      'En proceso',
      'Terminado',
      'Cancelado',
    ])
  })
})

describe('work item form', () => {
  it('starts as one unit of labor with no worker', () => {
    expect(NEW_WORK_ITEM_FORM).toEqual({
      kind: 'labor',
      description: '',
      quantity: '1',
      unit_price: '',
      worker_id: '',
    })
  })

  it('fills the form with a stored item', () => {
    expect(workItemFormValues(workItem1)).toEqual({
      kind: 'labor',
      description: 'Change brake pads',
      quantity: '1',
      unit_price: '1250.50',
      worker_id: worker1.id,
    })
    expect(workItemFormValues(workItem2).worker_id).toBe('')
  })

  it('offers no worker, then the active workers', () => {
    const options = workItemFields([worker1], null).find((field) => field.key === 'worker_id')?.options

    expect(options).toEqual([
      { value: '', label: 'Sin asignar' },
      { value: worker1.id, label: 'Worker 1' },
    ])
  })

  it('keeps the worker of the item as a choice when it is no longer active', () => {
    const options = workItemFields([], workItem1).find((field) => field.key === 'worker_id')?.options

    expect(options).toEqual([
      { value: '', label: 'Sin asignar' },
      { value: worker1.id, label: 'Worker 1 (inactivo)' },
    ])
    expect(workItemFields([worker1], workItem1).find((field) => field.key === 'worker_id')?.options).toEqual([
      { value: '', label: 'Sin asignar' },
      { value: worker1.id, label: 'Worker 1' },
    ])
  })

  it('accepts the limits of the backend', () => {
    expect(validateWorkItemForm(valid)).toEqual({})
    expect(
      validateWorkItemForm({
        ...valid,
        description: 'd'.repeat(300),
        quantity: '9999',
        unit_price: '999999.99',
      }),
    ).toEqual({})
    expect(validateWorkItemForm({ ...valid, unit_price: '0' })).toEqual({})
  })

  it('asks for a description and limits its length', () => {
    expect(validateWorkItemForm({ ...valid, description: '' })).toEqual({
      description: 'Escribe la descripción',
    })
    expect(validateWorkItemForm({ ...valid, description: 'd'.repeat(301) })).toEqual({
      description: 'No puede tener más de 300 caracteres',
    })
  })

  test.prop([fc.integer({ min: 1, max: 9999 })])('accepts any quantity from 1 to 9999', (quantity) => {
    expect(validateWorkItemForm({ ...valid, quantity: String(quantity) })).toEqual({})
  })

  it.each(['', '0', '10000', '1.5', '-1', 'two', '00000'])('rejects the quantity "%s"', (quantity) => {
    expect(validateWorkItemForm({ ...valid, quantity })).toEqual({
      quantity: 'La cantidad debe ser un número entero entre 1 y 9999',
    })
  })

  it('asks for a price and rejects one it cannot read', () => {
    expect(validateWorkItemForm({ ...valid, unit_price: '' })).toEqual({
      unit_price: 'Escribe el precio unitario',
    })
    expect(validateWorkItemForm({ ...valid, unit_price: '12.345' })).toEqual({
      unit_price: 'El precio va en pesos, con hasta dos decimales y sin comas; máximo 999999.99',
    })
  })

  it('builds a new item without a worker when none was chosen', () => {
    expect(newWorkItemBody(valid)).toEqual({
      kind: 'labor',
      description: 'Change brake pads',
      quantity: 1,
      unit_price_cents: 125050,
    })
    expect(newWorkItemBody({ ...valid, kind: 'outsourced', quantity: '3', worker_id: worker1.id })).toEqual({
      kind: 'outsourced',
      description: 'Change brake pads',
      quantity: 3,
      unit_price_cents: 125050,
      worker_id: worker1.id,
    })
  })

  it('finds no change in a stored item, even when its price is typed another way', () => {
    expect(workItemChanges(workItem1, workItemFormValues(workItem1))).toEqual({})
    expect(workItemChanges(workItem1, { ...workItemFormValues(workItem1), unit_price: '1250.5' })).toEqual({})
  })

  it('keeps only the fields that changed', () => {
    const stored = workItemFormValues(workItem1)

    expect(workItemChanges(workItem1, { ...stored, kind: 'part' })).toEqual({ kind: 'part' })
    expect(workItemChanges(workItem1, { ...stored, description: 'Other' })).toEqual({ description: 'Other' })
    expect(workItemChanges(workItem1, { ...stored, quantity: '2' })).toEqual({ quantity: 2 })
    expect(workItemChanges(workItem1, { ...stored, unit_price: '10' })).toEqual({ unit_price_cents: 1000 })
    expect(workItemChanges(workItem1, { ...stored, worker_id: '' })).toEqual({ worker_id: null })
    expect(workItemChanges(workItem2, { ...workItemFormValues(workItem2), worker_id: worker1.id })).toEqual({
      worker_id: worker1.id,
    })
  })
})

describe('cancel form', () => {
  it('asks for the reason and limits its length', () => {
    expect(validateCancelForm({ reason: 'Customer declined' })).toEqual({})
    expect(validateCancelForm({ reason: 'r'.repeat(300) })).toEqual({})
    expect(validateCancelForm({ reason: '' })).toEqual({ reason: 'Escribe el motivo de la cancelación' })
    expect(validateCancelForm({ reason: 'r'.repeat(301) })).toEqual({
      reason: 'No puede tener más de 300 caracteres',
    })
  })
})
