import type { ReactNode } from 'react'

const TONES = {
  neutral: 'bg-ink/6 text-ink',
  muted: 'bg-ink/6 text-ink-muted',
  waiting: 'bg-danger/10 text-danger',
  active: 'bg-accent/8 text-accent-strong',
  ready: 'bg-ok/10 text-ok',
}

export type PillTone = keyof typeof TONES

/** A short state in its own color. The color only helps: the text always says the state. */
export function Pill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  )
}

/** Whether a record is in use, as the tables show it. */
export function ActivePill({ active }: { active: boolean }) {
  return <Pill tone={active ? 'ready' : 'muted'}>{active ? 'Sí' : 'No'}</Pill>
}
