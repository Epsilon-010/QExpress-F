/** Rows asked per page in the paginated lists. */
export const PAGE_SIZE = 25

/** The most rows the API gives at once, for the fields that offer a whole list to choose from. */
export const LONGEST_PAGE = 100

/** Where a list is: the cursors of the pages opened after the first one. The last cursor opens the page on screen. */
export type Place = readonly string[]

export const FIRST_PLACE: Place = []

/** Which part of a searchable list is on screen. */
export interface ListQuery {
  q: string
  place: Place
}

export const FIRST_PAGE: ListQuery = { q: '', place: FIRST_PLACE }

/** The query parameters of the page at a place; the first page has no cursor. */
export function placeParams(place: Place) {
  const cursor = place.at(-1)
  return cursor === undefined ? { limit: PAGE_SIZE } : { limit: PAGE_SIZE, cursor }
}

/** The query parameters of a page of a search; a blank search is not sent. */
export function pageParams({ q, place }: ListQuery) {
  return q === '' ? placeParams(place) : { q, ...placeParams(place) }
}
