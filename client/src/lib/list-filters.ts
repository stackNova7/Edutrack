// What the lists of tasks and coursework share: a view, a search, some filters and a page,
// kept in the page address so that links, reloads and the back button all work.

export const PAGE_SIZE = 25

export interface ListFilters<View extends string> {
  view: View
  text: string
  page: number
}

/** The views above a list, and what each asks the API for. */
export type Views<View extends string> = Record<
  View,
  { label: string; query: Record<string, string> }
>

/** Filters with several values, by their name in the address or the request. */
type Choices = Record<string, readonly string[]>

export const splitList = (value: string | null) => (value ? value.split(',').filter(Boolean) : [])

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/**
 * The category or subject ids in an address, where 'none' stands for things without one. The API
 * refuses anything else, which would turn a mistyped link into an error page.
 */
export const splitIds = (value: string | null) =>
  splitList(value).filter((id) => id === 'none' || ID.test(id))

/** Reads the view, search and page from an address, ignoring anything it doesn't know. */
export function readBasics<View extends string>(
  search: URLSearchParams,
  views: Partial<Views<View>>,
  plainView: View,
): ListFilters<View> {
  const view = search.get('view') ?? ''
  const page = Number(search.get('page'))
  return {
    view: Object.hasOwn(views, view) ? (view as View) : plainView,
    text: search.get('q') ?? '',
    page: Number.isInteger(page) && page > 1 ? page : 1,
  }
}

const setChoices = (params: URLSearchParams, choices: Choices) => {
  for (const [name, values] of Object.entries(choices)) {
    if (values.length) params.set(name, values.join(','))
  }
}

/** The page address for some filters. Defaults are left out, so the plain list has none. */
export function toAddress(filters: ListFilters<string>, plainView: string, choices: Choices) {
  const search = new URLSearchParams()
  if (filters.view !== plainView) search.set('view', filters.view)
  if (filters.text) search.set('q', filters.text)
  setChoices(search, choices)
  if (filters.page > 1) search.set('page', String(filters.page))
  return search
}

/** The API request for some filters. */
export function toRequest(
  filters: ListFilters<string>,
  viewQuery: Record<string, string>,
  choices: Choices,
) {
  const query = new URLSearchParams(viewQuery)
  if (filters.text.trim()) query.set('q', filters.text.trim())
  setChoices(query, choices)
  query.set('limit', String(PAGE_SIZE))
  query.set('offset', String((filters.page - 1) * PAGE_SIZE))
  return query
}

export const toggled = <T>(values: readonly T[], value: T) =>
  values.includes(value) ? values.filter((other) => other !== value) : [...values, value]

/** The one category or subject an address is narrowed to, which something new can start with. */
export function onlyChoice(search: URLSearchParams, name: string) {
  const [id, ...others] = splitIds(search.get(name))
  return id !== 'none' && others.length === 0 ? id : undefined
}
