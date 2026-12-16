import type { LucideIcon } from 'lucide-react'
import { useId } from 'react'
import { FIELD_LABEL } from './styles.ts'

export interface Choice {
  value: string
  label: string
  Icon?: LucideIcon
  /** A line that explains the choice. */
  detail?: string
  /** How full a level is, from 0 to 1: drawn as a bar under the label. */
  level?: number
}

interface ChoiceFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  choices: readonly Choice[]
}

/** A few choices, all in sight, taken with one tap. For long lists there is `SelectField`. */
export function ChoiceField({ label, value, onChange, choices }: ChoiceFieldProps) {
  const id = useId()

  return (
    <div role="radiogroup" aria-labelledby={id} className="flex min-w-0 flex-col gap-1.5">
      <span id={id} className={FIELD_LABEL}>
        {label}
      </span>
      <div className="flex flex-wrap gap-2">
        {choices.map((choice) => (
          <ChoiceTile
            key={choice.value}
            choice={choice}
            group={id}
            chosen={choice.value === value}
            onChoose={() => onChange(choice.value)}
          />
        ))}
      </div>
    </div>
  )
}

interface ChoiceTileProps {
  choice: Choice
  group: string
  chosen: boolean
  onChoose: () => void
}

function ChoiceTile({
  choice: { value, label, Icon, detail, level },
  group,
  chosen,
  onChoose,
}: ChoiceTileProps) {
  const detailId = useId()

  return (
    <label className="relative flex min-h-11 flex-1 cursor-pointer items-center gap-2.5 rounded-xl border border-field-line bg-field px-3.5 py-2 text-sm font-medium transition-colors hover:border-ink has-checked:border-accent has-checked:bg-accent has-checked:text-accent-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
      <input
        type="radio"
        name={group}
        value={value}
        checked={chosen}
        onChange={onChoose}
        aria-label={label}
        aria-describedby={detail ? detailId : undefined}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
      {Icon ? <Icon aria-hidden="true" className="size-4.5 shrink-0" /> : null}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="whitespace-nowrap">{label}</span>
        {detail ? (
          <span id={detailId} className="text-xs font-normal opacity-85">
            {detail}
          </span>
        ) : null}
        {level === undefined ? null : (
          <span
            aria-hidden="true"
            className="h-1.5 w-full min-w-8 overflow-hidden rounded-full bg-current/20"
          >
            <span className="block h-full rounded-full bg-current" style={{ width: `${level * 100}%` }} />
          </span>
        )}
      </span>
    </label>
  )
}
