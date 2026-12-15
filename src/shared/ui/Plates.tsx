import { textOrDash } from './fieldRules.ts'

/** The plates of a vehicle, framed like the real ones; a dash when there are none. */
export function Plates({ value }: { value: string | null }) {
  return value ? (
    <span className="inline-block rounded-md border border-line px-2 py-0.5 text-[0.8125rem] font-medium tracking-wide whitespace-nowrap">
      {value}
    </span>
  ) : (
    textOrDash(value)
  )
}
