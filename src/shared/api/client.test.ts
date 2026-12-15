import { describe, expect, it, vi } from 'vitest'
import { inOrder, json, noContent, problem, stubApi } from '../../test/fakeApi.ts'
import { admin1, staff1 } from '../../test/fixtures.ts'
import { api, onSessionEnded } from './client.ts'

const unauthenticated = () => problem(401, 'Not authenticated')

describe('api client session refresh', () => {
  it('refreshes the session after a 401 and retries the request once', async () => {
    const { calls } = stubApi({
      'GET /api/v1/users': inOrder(unauthenticated, () => json(200, [admin1])),
      'POST /api/v1/auth/refresh': () => json(200, admin1),
    })

    const { data } = await api.GET('/api/v1/users')

    expect(data).toEqual([admin1])
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      'GET /api/v1/users',
      'POST /api/v1/auth/refresh',
      'GET /api/v1/users',
    ])
  })

  it('sends one refresh for two simultaneous 401s and retries both requests', async () => {
    let finishRefresh: (response: Response) => void = () => {}
    const refreshAnswer = new Promise<Response>((resolve) => {
      finishRefresh = resolve
    })
    const { callsTo } = stubApi({
      'GET /api/v1/users': inOrder(unauthenticated, () => json(200, [admin1, staff1])),
      'GET /api/v1/auth/me': inOrder(unauthenticated, () => json(200, admin1)),
      'POST /api/v1/auth/refresh': () => refreshAnswer,
    })

    const users = api.GET('/api/v1/users')
    const me = api.GET('/api/v1/auth/me')
    await vi.waitFor(() => {
      expect(callsTo('GET /api/v1/users')).toHaveLength(1)
      expect(callsTo('GET /api/v1/auth/me')).toHaveLength(1)
      expect(callsTo('POST /api/v1/auth/refresh')).toHaveLength(1)
    })
    finishRefresh(json(200, admin1))

    expect((await users).data).toEqual([admin1, staff1])
    expect((await me).data).toEqual(admin1)
    expect(callsTo('POST /api/v1/auth/refresh')).toHaveLength(1)
    expect(callsTo('GET /api/v1/users')).toHaveLength(2)
    expect(callsTo('GET /api/v1/auth/me')).toHaveLength(2)
  })

  it('starts a new refresh for a 401 that arrives after the previous refresh finished', async () => {
    const { callsTo } = stubApi({
      'GET /api/v1/users': inOrder(
        unauthenticated,
        () => json(200, []),
        unauthenticated,
        () => json(200, []),
      ),
      'POST /api/v1/auth/refresh': () => json(200, admin1),
    })

    await api.GET('/api/v1/users')
    await api.GET('/api/v1/users')

    expect(callsTo('POST /api/v1/auth/refresh')).toHaveLength(2)
  })

  it('retries a request with the same body', async () => {
    const body = { name: 'Staff 1', email: 'staff1@example.com', password: 'password-123', role: 'staff' }
    const { callsTo } = stubApi({
      'POST /api/v1/users': inOrder(unauthenticated, () => json(201, staff1)),
      'POST /api/v1/auth/refresh': () => json(200, admin1),
    })

    const { data } = await api.POST('/api/v1/users', { body: { ...body, role: 'staff', is_active: true } })

    expect(data).toEqual(staff1)
    expect(callsTo('POST /api/v1/users').map((call) => call.body)).toEqual([
      { ...body, is_active: true },
      { ...body, is_active: true },
    ])
  })

  it('ends the session and returns the 401 when the refresh is rejected', async () => {
    const ended = vi.fn<() => void>()
    const unsubscribe = onSessionEnded(ended)
    const { calls } = stubApi({
      'GET /api/v1/users': unauthenticated,
      'POST /api/v1/auth/refresh': () => problem(401, 'Session expired'),
    })

    const { data, response } = await api.GET('/api/v1/users')
    unsubscribe()

    expect(data).toBeUndefined()
    expect(response.status).toBe(401)
    expect(ended).toHaveBeenCalledTimes(1)
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      'GET /api/v1/users',
      'POST /api/v1/auth/refresh',
    ])
  })

  it('ends the session when the refresh cannot reach the server', async () => {
    const ended = vi.fn<() => void>()
    const unsubscribe = onSessionEnded(ended)
    stubApi({
      'GET /api/v1/users': unauthenticated,
      'POST /api/v1/auth/refresh': () => new TypeError('Failed to fetch'),
    })

    const { response } = await api.GET('/api/v1/users')
    unsubscribe()

    expect(response.status).toBe(401)
    expect(ended).toHaveBeenCalledTimes(1)
  })

  it.each([
    [429, 'Too many attempts; try again later'],
    [503, 'The system is busy; try again in a moment'],
    [500, 'Internal Server Error'],
  ])(
    'keeps the session when the refresh answers %i, and gives that answer to every caller',
    async (status, detail) => {
      const ended = vi.fn<() => void>()
      const unsubscribe = onSessionEnded(ended)
      const { callsTo } = stubApi({
        'GET /api/v1/users': unauthenticated,
        'GET /api/v1/workers': unauthenticated,
        'POST /api/v1/auth/refresh': () => problem(status, detail),
      })

      const answers = await Promise.all([api.GET('/api/v1/users'), api.GET('/api/v1/workers')])
      unsubscribe()

      for (const { response, error } of answers) {
        expect(response.status).toBe(status)
        expect(error?.detail).toBe(detail)
      }
      expect(ended).not.toHaveBeenCalled()
      expect(callsTo('POST /api/v1/auth/refresh')).toHaveLength(1)
      expect(callsTo('GET /api/v1/users')).toHaveLength(1)
    },
  )

  it('stops notifying a listener that unsubscribed', async () => {
    const ended = vi.fn<() => void>()
    onSessionEnded(ended)()
    stubApi({
      'GET /api/v1/users': unauthenticated,
      'POST /api/v1/auth/refresh': () => problem(401, 'Session expired'),
    })

    await api.GET('/api/v1/users')

    expect(ended).not.toHaveBeenCalled()
  })

  it('does not refresh again when the retried request is still rejected', async () => {
    const { calls } = stubApi({
      'GET /api/v1/users': unauthenticated,
      'POST /api/v1/auth/refresh': () => json(200, admin1),
    })

    const { response } = await api.GET('/api/v1/users')

    expect(response.status).toBe(401)
    expect(calls).toHaveLength(3)
  })

  it('does not refresh after a failed login', async () => {
    const { calls } = stubApi({
      'POST /api/v1/auth/login': () => problem(401, 'Invalid email or password'),
    })

    const { response } = await api.POST('/api/v1/auth/login', {
      body: { email: 'admin1@example.com', password: 'wrong-password' },
    })

    expect(response.status).toBe(401)
    expect(calls).toHaveLength(1)
  })

  it('does not refresh after a rejected refresh or logout', async () => {
    const { calls } = stubApi({
      'POST /api/v1/auth/refresh': () => problem(401, 'Session expired'),
      'POST /api/v1/auth/logout': unauthenticated,
    })

    await api.POST('/api/v1/auth/refresh')
    await api.POST('/api/v1/auth/logout')

    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      'POST /api/v1/auth/refresh',
      'POST /api/v1/auth/logout',
    ])
  })

  it('leaves other error answers alone', async () => {
    const { calls } = stubApi({
      'GET /api/v1/users': () => problem(403, 'You do not have permission to do this'),
    })

    const { error } = await api.GET('/api/v1/users')

    expect(error?.detail).toBe('You do not have permission to do this')
    expect(calls).toHaveLength(1)
  })

  it('passes a 204 answer through', async () => {
    stubApi({ 'POST /api/v1/auth/logout': noContent })

    const { response } = await api.POST('/api/v1/auth/logout')

    expect(response.status).toBe(204)
  })
})
