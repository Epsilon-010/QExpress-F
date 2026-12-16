import { Search } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { PAGE_SIZE } from './listQuery.ts'
import { BUTTON_SECONDARY, ROW_BUTTON } from './styles.ts'
import { TextField } from './TextField.tsx'

interface SearchBoxProps {
  label: string
  /** What can be searched, shown while the field is empty. */
  example?: string
  initialText?: string
  onSearch: (text: string) => void
}

/** A search field with its button; searching starts when the form is sent, with the text trimmed. */
export function SearchBox({ label, example, initialText = '', onSearch }: SearchBoxProps) {
  const [text, setText] = useState(initialText)

  function submit(event: FormEvent) {
    event.preventDefault()
    onSearch(text.trim())
  }

  return (
    <form onSubmit={submit} className="flex flex-1 items-end gap-3 max-sm:min-w-full sm:min-w-72">
      <div className="min-w-0 flex-1">
        <TextField
          label={label}
          type="text"
          value={text}
          onChange={setText}
          autoComplete="off"
          Icon={Search}
          example={example}
        />
      </div>
      <button type="submit" className={BUTTON_SECONDARY}>
        Buscar
      </button>
    </form>
  )
}

interface PagerProps {
  offset: number
  /** Rows on screen. */
  shown: number
  /** Every match, on all pages. */
  total: number
  onChange: (offset: number) => void
}

/** Says which rows of the total are on screen and moves one page back or forward. */
export function Pager({ offset, shown, total, onChange }: PagerProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 px-2">
      <p className="mr-auto text-sm text-ink-muted max-sm:w-full">
        {shown === 0 ? 'Sin resultados' : `Mostrando ${offset + 1}–${offset + shown} de ${total}`}
      </p>
      <button
        type="button"
        disabled={offset === 0}
        onClick={() => onChange(Math.max(0, offset - PAGE_SIZE))}
        className={`${ROW_BUTTON} max-sm:flex-1`}
      >
        Anterior
      </button>
      <button
        type="button"
        disabled={offset + PAGE_SIZE >= total}
        onClick={() => onChange(offset + PAGE_SIZE)}
        className={`${ROW_BUTTON} max-sm:flex-1`}
      >
        Siguiente
      </button>
    </div>
  )
}
