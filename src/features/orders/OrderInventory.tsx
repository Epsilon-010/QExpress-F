import { type FormEvent, useState } from 'react'
import { api } from '../../shared/api/client.ts'
import type { InventoryAnswer, InventoryConcept, InventoryItem } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { BUTTON_PRIMARY } from '../../shared/ui/styles.ts'
import { TextField } from '../../shared/ui/TextField.tsx'

type Section = InventoryConcept['section']
type Subsection = NonNullable<InventoryConcept['subsection']>

/** What the form holds for one concept: yes, no or not answered, and its note. */
interface Answer {
  present: boolean | null
  note: string
}

type Answers = Readonly<Record<string, Answer>>

const NO_ANSWER: Answer = { present: null, note: '' }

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

const YES_NO: readonly { label: string; present: boolean }[] = [
  { label: 'Sí', present: true },
  { label: 'No', present: false },
]

function storedAnswers(items: readonly InventoryItem[]): Answers {
  return Object.fromEntries(
    items.map((item) => [item.concept_id, { present: item.present, note: item.note ?? '' }]),
  )
}

interface Group {
  subsection: Subsection | null
  concepts: InventoryConcept[]
}

/** The concepts of one section, split where the subsection changes; the catalog comes already in order. */
function groupsOf(concepts: readonly InventoryConcept[]): Group[] {
  const groups: Group[] = []
  for (const concept of concepts) {
    const last = groups.at(-1)
    if (last?.subsection === concept.subsection) last.concepts.push(concept)
    else groups.push({ subsection: concept.subsection, concepts: [concept] })
  }
  return groups
}

/** The answered concepts as the backend takes them; a concept with no answer is left out. */
function answeredItems(concepts: readonly InventoryConcept[], answers: Answers): InventoryAnswer[] {
  return concepts.flatMap((concept): InventoryAnswer[] => {
    const { present, note } = answers[concept.id] ?? NO_ANSWER
    const trimmed = note.trim()
    if (concept.value_type === 'text')
      return trimmed === '' ? [] : [{ concept_id: concept.id, note: trimmed }]
    if (present === null) return []
    return [{ concept_id: concept.id, present, ...(trimmed === '' ? {} : { note: trimmed }) }]
  })
}

interface OrderInventoryProps {
  orderId: string
  /** The inventory the order has now. */
  stored: readonly InventoryItem[]
  /** Whether the order still takes changes. */
  editable: boolean
}

/** The yes/no inventory of the vehicle, laid out like the three columns of the paper order. */
export function OrderInventory({ orderId, stored, editable }: OrderInventoryProps) {
  const catalog = useLoaded('inventory-concepts', () => api.GET('/api/v1/inventory-concepts'))
  const change = useChange()
  const [answers, setAnswers] = useState(() => storedAnswers(stored))
  const [saved, setSaved] = useState(false)
  const concepts = catalog.state?.data?.items

  function answer(conceptId: string, next: Partial<Answer>) {
    setSaved(false)
    setAnswers((current) => ({ ...current, [conceptId]: { ...NO_ANSWER, ...current[conceptId], ...next } }))
  }

  async function save(event: FormEvent, known: readonly InventoryConcept[]) {
    event.preventDefault()
    setSaved(false)
    const accepted = await change.send(() =>
      api.PUT('/api/v1/orders/{order_id}/inventory', {
        params: { path: { order_id: orderId } },
        body: { items: answeredItems(known, answers) },
      }),
    )
    setSaved(accepted)
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Inventario del vehículo</h2>
      {catalog.state === null ? <LoadingScreen /> : null}
      <ErrorAlert message={catalog.state?.error} />
      {concepts ? (
        <form noValidate onSubmit={(event) => void save(event, concepts)} className="flex flex-col gap-4">
          <div className="grid gap-6 rounded border border-line bg-surface p-6 md:grid-cols-3">
            {SECTIONS.map((section) => (
              <div key={section.key} className="flex flex-col gap-3">
                <h3 className="font-semibold">{section.label}</h3>
                {groupsOf(concepts.filter((concept) => concept.section === section.key)).map((group) => (
                  <div key={group.subsection ?? 'general'} className="flex flex-col gap-1">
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
                        onAnswer={(next) => answer(concept.id, next)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <ErrorAlert message={change.error} />
          {saved ? <output className="text-sm text-ok">Inventario guardado.</output> : null}
          {editable ? (
            <button type="submit" disabled={change.saving} className={`${BUTTON_PRIMARY} self-start`}>
              {change.saving ? 'Guardando…' : 'Guardar inventario'}
            </button>
          ) : null}
        </form>
      ) : null}
    </section>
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

  return (
    <fieldset className="flex items-center justify-between gap-3 border-b border-line py-1 text-sm">
      <legend className="float-left">{concept.name}</legend>
      <span className="flex gap-3">
        {YES_NO.map(({ label, present }) => (
          <label key={label} className="flex items-center gap-1">
            <input
              type="radio"
              name={`inventory-${concept.id}`}
              checked={answer.present === present}
              disabled={!editable}
              onChange={() => onAnswer({ present })}
            />
            {label}
          </label>
        ))}
      </span>
    </fieldset>
  )
}
