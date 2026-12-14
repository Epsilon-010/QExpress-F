import { fc, test } from '@fast-check/vitest'
import { describe, expect, it } from 'vitest'
import { LOGIN_ERROR_MESSAGES, loginFailure } from './loginOutcome.ts'
import { returnPathFrom } from './returnPath.ts'
import { roleLabel } from './roleLabels.ts'

describe('roleLabel', () => {
  it('names each role in Spanish', () => {
    expect(roleLabel('admin')).toBe('Administrador')
    expect(roleLabel('staff')).toBe('Personal')
  })
})

describe('loginFailure', () => {
  it('reads a 401 and a 422 as wrong credentials', () => {
    expect(loginFailure(401)).toBe('invalid_credentials')
    expect(loginFailure(422)).toBe('invalid_credentials')
  })

  it('reads a 429 as too many attempts', () => {
    expect(loginFailure(429)).toBe('too_many_attempts')
  })

  test.prop([fc.integer({ min: 100, max: 599 })])('reads any other status as unavailable', (status) => {
    fc.pre(![401, 422, 429].includes(status))

    expect(loginFailure(status)).toBe('unavailable')
  })

  it('has the message the user reads for each failure', () => {
    expect(LOGIN_ERROR_MESSAGES).toEqual({
      invalid_credentials: 'Correo o contraseña incorrectos',
      too_many_attempts: 'Demasiados intentos. Intenta de nuevo más tarde.',
      unavailable: 'No se pudo conectar con el servidor',
    })
  })
})

describe('returnPathFrom', () => {
  it('returns the path saved by the session guard', () => {
    expect(returnPathFrom({ from: '/users?page=2' })).toBe('/users?page=2')
  })

  test.prop([fc.anything()])('falls back to the home page for any state without a local path', (state) => {
    fc.pre(!isLocalPathState(state))

    expect(returnPathFrom(state)).toBe('/')
  })

  test.prop([fc.webPath()])('never leaves the app', (path) => {
    expect(returnPathFrom({ from: `//example.com${path}` })).toBe('/')
    expect(returnPathFrom({ from: `https://example.com${path}` })).toBe('/')
  })

  it('does not send the user back to the login page', () => {
    expect(returnPathFrom({ from: '/login' })).toBe('/')
  })
})

function isLocalPathState(state: unknown): boolean {
  if (typeof state !== 'object' || state === null || !('from' in state)) return false
  return typeof state.from === 'string' && state.from.startsWith('/')
}
