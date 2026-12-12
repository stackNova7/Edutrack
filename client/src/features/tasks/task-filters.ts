import type { TaskPriority } from '@/lib/types'
import { PRIORITIES } from './labels'

export const PAGE_SIZE = 25

const OPEN = 'todo,in_progress'

/** The views above the list, and what each asks the API for. */
export const VIEWS = {
  open: { label: 'Open', query: { status: OPEN } },
  today: { label: 'Today', query: { status: OPEN, view: 'today' } },
  week: { label: 'Next 7 days', query: { status: OPEN, view: 'upcoming', days: '7' } },
  late: { label: 'Late', query: { view: 'overdue' } },
  done: { label: 'Done', query: { status: 'completed', sort: 'updated', order: 'desc' } },
} as const satisfies Record<string, { label: string; query: Record<string, string> }>

export type View = keyof typeof VIEWS

export interface TaskFilters {
  view: View
  text: string
  priorities: TaskPriority[]
  categoryIds: string[]
  page: number
}

const list = (value: string | null) => (value ? value.split(',').filter(Boolean) : [])

/** Reads the filters from the page address, ignoring anything it doesn't know. */
export function readFilters(search: URLSearchParams): TaskFilters {
  const view = search.get('view') ?? ''
  const priorities = list(search.get('priority'))
  const page = Number(search.get('page'))
  return {
    view: Object.hasOwn(VIEWS, view) ? (view as View) : 'open',
    text: search.get('q') ?? '',
    priorities: PRIORITIES.filter((priority) => priorities.includes(priority)),
    categoryIds: list(search.get('category')),
    page: Number.isInteger(page) && page > 1 ? page : 1,
  }
}

/** The page address for some filters. Defaults are left out, so the plain list is /tasks. */
export function filtersToSearch(filters: TaskFilters) {
  const search = new URLSearchParams()
  if (filters.view !== 'open') search.set('view', filters.view)
  if (filters.text) search.set('q', filters.text)
  if (filters.priorities.length) search.set('priority', filters.priorities.join(','))
  if (filters.categoryIds.length) search.set('category', filters.categoryIds.join(','))
  if (filters.page > 1) search.set('page', String(filters.page))
  return search
}

/** The API request for some filters. */
export function filtersToQuery(filters: TaskFilters) {
  const query = new URLSearchParams(VIEWS[filters.view].query)
  if (filters.text.trim()) query.set('q', filters.text.trim())
  if (filters.priorities.length) query.set('priority', filters.priorities.join(','))
  if (filters.categoryIds.length) query.set('categoryId', filters.categoryIds.join(','))
  query.set('limit', String(PAGE_SIZE))
  query.set('offset', String((filters.page - 1) * PAGE_SIZE))
  return query
}
