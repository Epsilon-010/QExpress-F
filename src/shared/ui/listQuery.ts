/** Rows asked per page in the paginated lists. */
export const PAGE_SIZE = 25

/** Which part of a searchable list is on screen. */
export interface ListQuery {
  q: string
  offset: number
}

export const FIRST_PAGE: ListQuery = { q: '', offset: 0 }

/** The query parameters of a page; a blank search is not sent. */
export function pageParams({ q, offset }: ListQuery) {
  return q === '' ? { limit: PAGE_SIZE, offset } : { q, limit: PAGE_SIZE, offset }
}
