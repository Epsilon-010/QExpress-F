import { vi } from 'vitest'

interface RecordedCall {
  method: string
  path: string
  body: unknown
}

type Reply = (call: RecordedCall) => Response | Error | Promise<Response>

/** Routes are keyed as "METHOD /path", for example "GET /api/v1/users". */
type Routes = Record<string, Reply>

export function json(status: number, body: unknown): Response {
  const contentType = status >= 400 ? 'application/problem+json' : 'application/json'
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': contentType } })
}

export function problem(status: number, detail: string): Response {
  return json(status, { type: 'about:blank', title: 'Error', status, detail })
}

export function noContent(): Response {
  return new Response(null, { status: 204 })
}

/** Answers with each reply in turn; the last one repeats. */
export function inOrder(...replies: [Reply, ...Reply[]]): Reply {
  let index = 0
  return (call) => {
    const reply = replies[Math.min(index, replies.length - 1)] ?? replies[0]
    index += 1
    return reply(call)
  }
}

/**
 * Replaces global `fetch` with a router over the given replies and records every request.
 * A request with no route rejects, like a network failure, and still appears in `calls`.
 */
export function stubApi(routes: Routes) {
  const calls: RecordedCall[] = []

  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    if (!(input instanceof Request)) throw new Error('fetch was not called with a Request')
    const text = await input.clone().text()
    const call: RecordedCall = {
      method: input.method,
      path: new URL(input.url).pathname,
      body: text === '' ? undefined : (JSON.parse(text) as unknown),
    }
    calls.push(call)
    const reply = routes[`${call.method} ${call.path}`]
    if (!reply) throw new Error(`Unexpected request: ${call.method} ${call.path}`)
    const result = await reply(call)
    if (result instanceof Error) throw result
    return result
  })
  vi.stubGlobal('fetch', fetchMock)

  return {
    calls,
    callsTo: (route: string) => calls.filter((call) => `${call.method} ${call.path}` === route),
  }
}
