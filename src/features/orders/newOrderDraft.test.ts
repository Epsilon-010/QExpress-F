import { afterEach, describe, expect, it, vi } from 'vitest'
import { EMPTY_CUSTOMER_FORM } from '../customers/customerFormRules.ts'
import { EMPTY_VEHICLE_FORM } from '../vehicles/vehicleFormRules.ts'
import {
  forgetEveryNewOrderDraft,
  forgetNewOrderDraft,
  newOrderDraftKey,
  readNewOrderDraft,
  writeNewOrderDraft,
} from './newOrderDraft.ts'
import { EMPTY_RECEPTION_FORM } from './receptionFormRules.ts'

const draft = {
  requestId: 'request-1',
  customer: null,
  vehicleChoice: null,
  customerValues: { ...EMPTY_CUSTOMER_FORM, name: 'Guest 1' },
  vehicleValues: EMPTY_VEHICLE_FORM,
  receptionValues: EMPTY_RECEPTION_FORM,
  answers: {},
  savedAt: '2026-12-17T10:00:00.000Z',
}

describe('new order draft', () => {
  afterEach(() => vi.restoreAllMocks())

  it('reads back what was written, for that user only', () => {
    writeNewOrderDraft('user-1', draft)

    expect(readNewOrderDraft('user-1')).toEqual({ ...draft, version: 1 })
    expect(readNewOrderDraft('user-2')).toBeNull()
  })

  it.each([
    ['text that is not JSON', '{'],
    ['a draft of another version', JSON.stringify({ ...draft, version: 99 })],
    ['a draft with a missing part', JSON.stringify({ ...draft, answers: undefined, version: 1 })],
    ['a draft with a date that is not one', JSON.stringify({ ...draft, savedAt: 'yesterday', version: 1 })],
  ])('ignores %s', (_case, stored) => {
    localStorage.setItem(newOrderDraftKey('user-1'), stored)

    expect(readNewOrderDraft('user-1')).toBeNull()
  })

  it('never fails when the browser refuses its storage, so the logout still ends the session', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError')
    })
    localStorage.setItem(newOrderDraftKey('user-1'), '{}')

    expect(() => forgetNewOrderDraft('user-1')).not.toThrow()
    expect(() => forgetEveryNewOrderDraft()).not.toThrow()
  })
})
