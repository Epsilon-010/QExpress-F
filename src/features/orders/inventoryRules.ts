import type { InventoryAnswer, InventoryConcept, InventoryItem } from '../../shared/api/types.ts'

type Subsection = NonNullable<InventoryConcept['subsection']>

/** What the form holds for one concept: yes, no or not answered, and its note. */
export interface Answer {
  present: boolean | null
  note: string
}

export type Answers = Readonly<Record<string, Answer>>

export const NO_ANSWER: Answer = { present: null, note: '' }

export function storedAnswers(items: readonly InventoryItem[]): Answers {
  return Object.fromEntries(
    items.map((item) => [item.concept_id, { present: item.present, note: item.note ?? '' }]),
  )
}

export interface Group {
  subsection: Subsection | null
  concepts: InventoryConcept[]
}

/** The concepts of one section, split where the subsection changes; the catalog comes already in order. */
export function groupsOf(concepts: readonly InventoryConcept[]): Group[] {
  const groups: Group[] = []
  for (const concept of concepts) {
    const last = groups.at(-1)
    if (last?.subsection === concept.subsection) last.concepts.push(concept)
    else groups.push({ subsection: concept.subsection, concepts: [concept] })
  }
  return groups
}

/** The yes/no concepts still without an answer; the concepts of free text are not questions. */
export function unansweredOf(concepts: readonly InventoryConcept[], answers: Answers): InventoryConcept[] {
  return concepts.filter(
    (concept) => concept.value_type === 'yes_no' && (answers[concept.id] ?? NO_ANSWER).present === null,
  )
}

/** The answers with No on every question that had none. */
export function denyUnanswered(concepts: readonly InventoryConcept[], answers: Answers): Answers {
  return {
    ...answers,
    ...Object.fromEntries(
      unansweredOf(concepts, answers).map(({ id }) => [id, { ...NO_ANSWER, ...answers[id], present: false }]),
    ),
  }
}

/** The answered concepts as the backend takes them; a concept with no answer is left out. */
export function answeredItems(concepts: readonly InventoryConcept[], answers: Answers): InventoryAnswer[] {
  return concepts.flatMap((concept): InventoryAnswer[] => {
    const { present, note } = answers[concept.id] ?? NO_ANSWER
    const trimmed = note.trim()
    if (concept.value_type === 'text')
      return trimmed === '' ? [] : [{ concept_id: concept.id, note: trimmed }]
    if (present === null) return []
    return [{ concept_id: concept.id, present, ...(trimmed === '' ? {} : { note: trimmed }) }]
  })
}
