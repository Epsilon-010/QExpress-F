import type { InventoryConcept } from '../../shared/api/types.ts'
import { ROW_BUTTON } from '../../shared/ui/styles.ts'
import { TextField } from '../../shared/ui/TextField.tsx'
import { type Answer, type Answers, groupsOf, NO_ANSWER, unansweredOf } from './inventoryRules.ts'

type Section = InventoryConcept['section']
type Subsection = NonNullable<InventoryConcept['subsection']>

/** The three columns of the inventory on the paper order, left to right. */
const SECTIONS: readonly { key: Section; label: string }[] = [
  { key: 'exterior', label: 'Exteriores' },
  { key: 'interior', label: 'Interiores' },
  { key: 'accessory', label: 'Accesorios' },
]

const SUBSECTION_LABELS: Record<Subsection, string> = {
  documents: 'Documentos',
  mats: 'Tapetes',
  mechanical: 'Componentes mecánicos',
}

/** The concept whose "MCA" on the paper form asks the brand, written in its note. */
const BATTERY = 'Batería (MCA)'
const BATTERY_BRAND = 'Marca de la batería'

const YES_NO: readonly { label: string; present: boolean }[] = [
  { label: 'Sí', present: true },
  { label: 'No', present: false },
]

interface InventoryQuestionsProps {
  concepts: readonly InventoryConcept[]
  answers: Answers
  /** Whether the answers can still change. */
  editable: boolean
  onAnswer: (conceptId: string, next: Partial<Answer>) => void
  onDenyUnanswered: () => void
}

/** The yes/no inventory laid out like the three columns of the paper order. */
export function InventoryQuestions({
  concepts,
  answers,
  editable,
  onAnswer,
  onDenyUnanswered,
}: InventoryQuestionsProps) {
  const questions = concepts.filter((concept) => concept.value_type === 'yes_no').length
  const unanswered = unansweredOf(concepts, answers).length

  return (
    <>
      {editable ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-canvas px-4 py-3">
          <p className="text-sm font-medium">
            {questions - unanswered} de {questions} conceptos contestados
          </p>
          <button type="button" disabled={unanswered === 0} onClick={onDenyUnanswered} className={ROW_BUTTON}>
            Marcar No en lo que falta
          </button>
        </div>
      ) : null}
      <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
        {SECTIONS.map((section) => (
          <div key={section.key} className="flex flex-col gap-3">
            <h3 className="border-b-2 border-accent pb-2 font-semibold">{section.label}</h3>
            {groupsOf(concepts.filter((concept) => concept.section === section.key)).map((group) => (
              <div key={group.concepts[0]?.id} className="flex flex-col gap-1">
                {group.subsection ? (
                  <h4 className="text-sm font-medium text-ink-muted">
                    {SUBSECTION_LABELS[group.subsection]}
                  </h4>
                ) : null}
                {group.concepts.map((concept) => (
                  <ConceptAnswer
                    key={concept.id}
                    concept={concept}
                    answer={answers[concept.id] ?? NO_ANSWER}
                    editable={editable}
                    onAnswer={(next) => onAnswer(concept.id, next)}
                  />
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  )
}

interface ConceptAnswerProps {
  concept: InventoryConcept
  answer: Answer
  editable: boolean
  onAnswer: (next: Partial<Answer>) => void
}

function ConceptAnswer({ concept, answer, editable, onAnswer }: ConceptAnswerProps) {
  if (concept.value_type === 'text') {
    return editable ? (
      <TextField
        label={concept.name}
        type="text"
        value={answer.note}
        onChange={(note) => onAnswer({ note })}
        autoComplete="off"
      />
    ) : (
      <p className="text-sm">
        {concept.name}: {answer.note === '' ? '—' : answer.note}
      </p>
    )
  }

  const question = (
    <fieldset className="flex min-h-12 items-center justify-between gap-3 border-b border-line py-1.5 text-sm">
      <legend className="float-left">{concept.name}</legend>
      <span className="flex shrink-0 gap-1 rounded-full bg-raised p-1">
        {YES_NO.map(({ label, present }) => (
          <label
            key={label}
            className={`${present ? 'has-checked:bg-ok' : 'has-checked:bg-ink'} relative flex min-h-8 min-w-11 max-lg:min-h-10 max-lg:min-w-13 items-center justify-center rounded-full px-3 font-medium text-ink-muted transition-colors has-checked:text-surface has-enabled:cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-ink`}
          >
            <input
              type="radio"
              name={`inventory-${concept.id}`}
              checked={answer.present === present}
              disabled={!editable}
              className="absolute inset-0 cursor-[inherit] opacity-0"
              onChange={() => onAnswer({ present })}
            />
            {label}
          </label>
        ))}
      </span>
    </fieldset>
  )
  if (concept.name !== BATTERY) return question

  return (
    <div className="flex flex-col gap-2 pb-2">
      {question}
      {editable ? (
        <TextField
          label={BATTERY_BRAND}
          type="text"
          value={answer.note}
          onChange={(note) => onAnswer({ note })}
          autoComplete="off"
        />
      ) : (
        <p className="text-sm">
          {BATTERY_BRAND}: {answer.note === '' ? '—' : answer.note}
        </p>
      )}
    </div>
  )
}
