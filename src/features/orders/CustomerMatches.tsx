import { useEffect, useState } from 'react'
import { api } from '../../shared/api/client.ts'
import type { Customer } from '../../shared/api/types.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { Initials } from '../../shared/ui/NameTag.tsx'
import { customerLabel } from '../customers/customerFormRules.ts'

const MAX_MATCHES = 5
const MIN_LENGTH = 3
/** Long enough not to ask for every letter, short enough not to be noticed. */
const PAUSE_MS = 250

interface CustomerMatchesProps {
  /** The name or the phone being typed. */
  text: string
  onChoose: (customer: Customer) => void
}

/** The registered customers that look like the one being typed, so nobody is registered twice. */
export function CustomerMatches({ text, onChoose }: CustomerMatchesProps) {
  const typed = text.trim()
  const [settled, setSettled] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setSettled(typed), PAUSE_MS)
    return () => clearTimeout(timer)
  }, [typed])

  return typed.length >= MIN_LENGTH && settled.length >= MIN_LENGTH ? (
    <Matches text={settled} onChoose={onChoose} />
  ) : null
}

function Matches({ text, onChoose }: CustomerMatchesProps) {
  const { state } = useLoaded(text, () =>
    api.GET('/api/v1/customers', { params: { query: { q: text, limit: MAX_MATCHES, offset: 0 } } }),
  )
  if (state?.error) return <ErrorAlert message="No se pudo revisar si el cliente ya está registrado." />
  const page = state?.data
  if (!page?.items.length) return null

  return (
    <div aria-live="polite" className="flex flex-col gap-2 rounded-xl bg-canvas p-3">
      <p className="text-sm text-ink-muted">Ya registrados. Si es uno de ellos, tócalo:</p>
      <ul className="flex flex-wrap gap-2">
        {page.items.map((customer) => (
          <li key={customer.id} className="min-w-0">
            <button
              type="button"
              aria-label={`Usar a ${customerLabel(customer)}`}
              onClick={() => onChoose(customer)}
              className="flex max-w-full cursor-pointer items-center gap-2.5 rounded-xl bg-surface px-3 py-2 text-left text-sm transition-colors hover:bg-raised"
            >
              <Initials name={customer.name} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{customer.name}</span>
                {customer.phone === null ? null : <span className="text-ink-muted">{customer.phone}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {page.total > page.items.length ? (
        <p className="text-sm text-ink-muted">Hay más clientes; escribe más para acotar.</p>
      ) : null}
    </div>
  )
}
