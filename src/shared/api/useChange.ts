import { useState } from 'react'
import { GENERIC_ERROR_MESSAGE, problemMessage } from './problemMessage.ts'

/** The answer of a request that changes something: only whether it worked and why not. */
type ChangeAnswer = Promise<{ response: Response; error?: unknown }>

/**
 * Sends the changes of a screen. `saving` is true while a change is on its way, `busyId` is the row
 * that change belongs to (so the screen can disable its actions) and `error` is the message of the
 * last change that failed.
 */
export function useChange() {
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  /** Sends one change, of the row `rowId` when it has one; resolves to whether it was accepted. */
  async function send(request: () => ChangeAnswer, rowId: string | null = null): Promise<boolean> {
    setSaving(true)
    setBusyId(rowId)
    setError(null)
    let failure: string | null = null
    try {
      const answer = await request()
      if (!answer.response.ok) failure = problemMessage(answer.error)
    } catch {
      failure = GENERIC_ERROR_MESSAGE
    }
    setSaving(false)
    setBusyId(null)
    setError(failure)
    return failure === null
  }

  return { saving, busyId, error, send, clearError: () => setError(null) }
}
