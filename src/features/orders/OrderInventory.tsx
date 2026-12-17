import { ListChecks } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { api } from '../../shared/api/client.ts'
import type { InventoryConcept, InventoryItem } from '../../shared/api/types.ts'
import { useChange } from '../../shared/api/useChange.ts'
import { useLoaded } from '../../shared/api/useLoaded.ts'
import { ErrorAlert } from '../../shared/ui/DataTable.tsx'
import { LoadingScreen } from '../../shared/ui/LoadingScreen.tsx'
import { SectionCard } from '../../shared/ui/SectionCard.tsx'
import { BUTTON_PRIMARY } from '../../shared/ui/styles.ts'
import { InventoryQuestions } from './InventoryQuestions.tsx'
import { type Answer, answeredItems, denyUnanswered, NO_ANSWER, storedAnswers } from './inventoryRules.ts'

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
    <SectionCard
      id="inventario"
      title="Inventario del vehículo"
      Icon={ListChecks}
      description="Lo que trae el vehículo al llegar."
    >
      {catalog.state === null ? <LoadingScreen /> : null}
      <ErrorAlert message={catalog.state?.error} />
      {concepts ? (
        <form noValidate onSubmit={(event) => void save(event, concepts)} className="flex flex-col gap-4">
          <InventoryQuestions
            concepts={concepts}
            answers={answers}
            editable={editable}
            onAnswer={answer}
            onDenyUnanswered={() => {
              setSaved(false)
              setAnswers((current) => denyUnanswered(concepts, current))
            }}
          />
          <ErrorAlert message={change.error} />
          {saved ? <output className="text-sm text-ok">Inventario guardado.</output> : null}
          {editable ? (
            <button type="submit" disabled={change.saving} className={`${BUTTON_PRIMARY} self-start`}>
              {change.saving ? 'Guardando…' : 'Guardar inventario'}
            </button>
          ) : null}
        </form>
      ) : null}
    </SectionCard>
  )
}
