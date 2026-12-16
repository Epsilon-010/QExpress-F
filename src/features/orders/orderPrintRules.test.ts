import { describe, expect, it } from 'vitest'
import { antennaConcept, matsConcept, notification1, order1, otherConcept } from '../../test/fixtures.ts'
import { inventoryRows, noticeOf, printedDate, printedTime } from './orderPrintRules.ts'

describe('printed inventory', () => {
  const answers = [
    { concept_id: antennaConcept.id, present: true, note: 'Bent' },
    { concept_id: matsConcept.id, present: false, note: null },
  ]

  it('marks the answer of each concept of the column and keeps its note', () => {
    expect(inventoryRows('exterior', [matsConcept, antennaConcept], answers)).toEqual([
      { kind: 'concept', id: antennaConcept.id, name: 'Antena', present: true, note: 'Bent' },
      { kind: 'fuel' },
    ])
  })

  it('opens a heading row where a subsection starts, not after it ends', () => {
    const first = { ...antennaConcept, id: 'first', section: 'interior' as const, name: 'Radio', position: 1 }
    const last = { ...first, id: 'last', name: 'Cristales', position: 3 }

    expect(inventoryRows('interior', [last, matsConcept, first], answers)).toEqual([
      { kind: 'concept', id: 'first', name: 'Radio', present: null, note: null },
      { kind: 'heading', label: 'TAPETES' },
      { kind: 'concept', id: matsConcept.id, name: matsConcept.name, present: false, note: null },
      { kind: 'concept', id: 'last', name: 'Cristales', present: null, note: null },
    ])
  })

  it('keeps the written value of a text concept', () => {
    const written = [{ concept_id: otherConcept.id, present: null, note: 'Roof rack' }]

    expect(inventoryRows('accessory', [otherConcept], written)).toEqual([
      { kind: 'concept', id: otherConcept.id, name: 'Otras', present: null, note: 'Roof rack' },
    ])
  })
})

describe('printed notice', () => {
  it('is the first one given, the one the storage fee counts from', () => {
    const later = {
      ...notification1,
      id: 'later',
      notified_at: '2026-12-16T17:00:00Z',
      phone: '555 000 1122',
    }

    expect(noticeOf({ ...order1, notifications: [later, notification1] })).toEqual({
      date: printedDate(notification1.notified_at),
      phone: notification1.phone,
    })
  })

  it('leaves the cancelled notices out', () => {
    const cancelled = { ...notification1, cancelled_at: '2026-12-15T17:30:00Z', cancel_reason: 'Wrong phone' }
    const standing = { ...notification1, id: 'standing', notified_at: '2026-12-16T17:00:00Z', phone: '555 1' }

    expect(noticeOf({ ...order1, notifications: [cancelled, standing] })).toEqual({
      date: printedDate(standing.notified_at),
      phone: '555 1',
    })
    expect(noticeOf({ ...order1, notifications: [cancelled] })).toEqual({
      date: '',
      phone: order1.notify_phone,
    })
  })

  it('has no date yet and the phone to call when nobody was told', () => {
    expect(noticeOf(order1)).toEqual({ date: '', phone: order1.notify_phone })
    expect(noticeOf({ ...order1, notify_phone: null })).toEqual({ date: '', phone: order1.customer.phone })
    const customer = { ...order1.customer, phone: null }
    expect(noticeOf({ ...order1, notify_phone: null, customer })).toEqual({ date: '', phone: '' })
  })
})

describe('printed moments', () => {
  it('are a date and a time apart, and blank when there is none', () => {
    const moment = new Date(2026, 11, 4, 16, 5).toISOString()

    expect(printedDate(moment)).toBe('04/12/2026')
    expect(printedTime(moment)).toBe('16:05')
    expect([printedDate(null), printedTime(null)]).toEqual(['', ''])
  })
})
