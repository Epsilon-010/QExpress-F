function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/)
  return [words[0], words.length > 1 ? words.at(-1) : '']
    .map((word) => Array.from(word ?? '')[0] ?? '')
    .join('')
    .toUpperCase()
}

/** The initials of a person in a circle. They are drawn by the style sheet, so they are not part of the text. */
export function Initials({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      data-initials={initialsOf(name)}
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-ink/6 text-xs font-semibold text-ink-muted before:content-[attr(data-initials)]"
    />
  )
}
