import { useEffect, useEffectEvent, useState } from 'react'
import { GENERIC_ERROR_MESSAGE, problemMessage } from './problemMessage.ts'

/** What the server last answered to a read: the data, or the reason it could not be read. */
type Loaded<T> = { data: T; error: null } | { data: null; error: string }

type ReadAnswer<T> = Promise<{ data?: T; error?: unknown }>

async function load<T>(request: () => ReadAnswer<T>): Promise<Loaded<T>> {
  try {
    const { data, error } = await request()
    return data === undefined ? { data: null, error: problemMessage(error) } : { data, error: null }
  } catch {
    return { data: null, error: GENERIC_ERROR_MESSAGE }
  }
}

/**
 * Reads from the API when the screen opens, every time `key` changes and on `reload()`.
 * `state` is null until the first answer; later reads keep the previous answer on screen until theirs arrives.
 */
export function useLoaded<T>(key: string, request: () => ReadAnswer<T>) {
  const [state, setState] = useState<Loaded<T> | null>(null)
  const [version, setVersion] = useState(0)
  // The event always calls the latest `request`; `key` and `version` only say when to read again.
  const read = useEffectEvent((_key: string, _version: number) => load(request))

  useEffect(() => {
    let active = true
    void read(key, version).then((next) => {
      if (active) setState(next)
    })
    return () => {
      active = false
    }
  }, [key, version])

  return { state, reload: () => setVersion((current) => current + 1) }
}
