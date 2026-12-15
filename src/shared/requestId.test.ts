import { describe, expect, it, vi } from 'vitest'
import { newRequestId } from './requestId.ts'

const UUID4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('request id', () => {
  it('is a new UUID4 every time', () => {
    const ids = [newRequestId(), newRequestId()]

    expect(new Set(ids).size).toBe(2)
    for (const id of ids) expect(id).toMatch(UUID4)
  })

  it('is also a UUID4 where the browser has no randomUUID, as on plain http', () => {
    const random = globalThis.crypto
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array<ArrayBuffer>) => random.getRandomValues(bytes),
    })

    const ids = Array.from({ length: 50 }, newRequestId)

    expect(new Set(ids).size).toBe(50)
    for (const id of ids) expect(id).toMatch(UUID4)
  })

  it('writes every random byte in order, with the version and the variant in their place', () => {
    vi.stubGlobal('crypto', { getRandomValues: (bytes: Uint8Array) => bytes.map((_, index) => index) })

    expect(newRequestId()).toBe('00010203-0405-4607-8809-0a0b0c0d0e0f')
  })
})
