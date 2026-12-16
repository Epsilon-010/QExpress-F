interface AmountListProps {
  label: string
  /** The last amount is the result of the others, so it stands out. */
  amounts: readonly (readonly [label: string, amount: string])[]
}

/** Amounts of money side by side, with the one that matters most at the end. */
export function AmountList({ label, amounts }: AmountListProps) {
  return (
    <ul aria-label={label} className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
      {amounts.map(([name, amount]) => (
        <li
          key={name}
          className="flex min-w-28 flex-col rounded-xl bg-canvas px-4 py-2.5 text-sm text-ink-muted last:bg-ink last:text-surface max-sm:last:odd:col-span-2"
        >
          <span>{name}</span> <span className="text-base font-semibold tabular-nums">{amount}</span>
        </li>
      ))}
    </ul>
  )
}
