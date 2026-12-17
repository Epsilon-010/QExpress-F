import { vi } from 'vitest'

interface RecordedCall {
  method: string
  path: string
  body: unknown
}

type Reply = (call: RecordedCall & { url: string }) => Response | Error | Promise<Response>

/** Routes are keyed as "METHOD /path", for example "GET /api/v1/users". */
type Routes = Record<string, Reply>

export function json(status: number, body: unknown): Response {
  const contentType = status >= 400 ? 'application/problem+json' : 'application/json'
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': contentType } })
}

/** One page of a list. `next` is the cursor of the following page; without it, this one is the last. */
export function pageOf(
  items: readonly unknown[],
  total = items.length,
  next: string | null = null,
): Response {
  return json(200, { items, total, next_cursor: next })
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

const routeOf = (call: RecordedCall | undefined) => (call ? `${call.method} ${call.path}` : '')

/**
 * Replaces global `fetch` with a router over the given replies and records every request.
 * A request with no route rejects, like a network failure, and still appears in `calls`.
 */
export function stubApi(routes: Routes) {
  const calls: RecordedCall[] = []
  // Query strings are kept apart from `calls`, so a call still reads as method, path and body.
  const queries: Record<string, string>[] = []

  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    if (!(input instanceof Request)) throw new Error('fetch was not called with a Request')
    const text = await input.clone().text()
    const call: RecordedCall = {
      method: input.method,
      path: new URL(input.url).pathname,
      body: text === '' ? undefined : (JSON.parse(text) as unknown),
    }
    calls.push(call)
    queries.push(Object.fromEntries(new URL(input.url).searchParams))
    const reply = routes[`${call.method} ${call.path}`]
    if (!reply) throw new Error(`Unexpected request: ${call.method} ${call.path}`)
    const result = await reply({ ...call, url: input.url })
    if (result instanceof Error) throw result
    return result
  })
  vi.stubGlobal('fetch', fetchMock)

  return {
    calls,
    callsTo: (route: string) => calls.filter((call) => `${call.method} ${call.path}` === route),
    /** The query parameters of every request to `route`, in the order they were sent. */
    queriesTo: (route: string) => queries.filter((_, index) => routeOf(calls[index]) === route),
  }
}
