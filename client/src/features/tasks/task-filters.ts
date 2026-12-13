import {
  type ListFilters,
  PAGE_SIZE,
  readBasics,
  splitIds,
  splitList,
  toAddress,
  toRequest,
  type Views,
} from '@/lib/list-filters'
import type { TaskPriority, TaskStatus } from '@/lib/types'
import { PRIORITIES } from './labels'

const OPEN = 'todo,in_progress'
const NEWEST = { sort: 'updated', order: 'desc' }

export const VIEWS = {
  open: { label: 'Open', query: { status: OPEN } },
  today: { label: 'Today', query: { status: OPEN, view: 'today' } },
  week: { label: 'Next 7 days', query: { status: OPEN, view: 'upcoming', days: '7' } },
  late: { label: 'Late', query: { view: 'overdue' } },
  done: { label: 'Done', query: { status: 'completed', ...NEWEST } },
} as const satisfies Views<string>

export type View = keyof typeof VIEWS

/** The board has a column for each status, so its views only choose between dates. */
export const BOARD_VIEWS: Partial<Views<View>> = {
  open: { label: 'All', query: {} },
  today: { label: 'Today', query: { view: 'today' } },
  week: { label: 'Next 7 days', query: { view: 'upcoming', days: '7' } },
}

export type Layout = 'list' | 'board'

export interface TaskFilters extends ListFilters<View> {
  layout: Layout
  priorities: TaskPriority[]
  categoryIds: string[]
}

export function readFilters(search: URLSearchParams): TaskFilters {
  const layout = search.get('layout') === 'board' ? 'board' : 'list'
  const priorities = splitList(search.get('priority'))
  return {
    ...readBasics<View>(search, layout === 'board' ? BOARD_VIEWS : VIEWS, 'open'),
    layout,
    priorities: PRIORITIES.filter((priority) => priorities.includes(priority)),
    categoryIds: splitIds(search.get('category')),
  }
}

export function filtersToSearch(filters: TaskFilters) {
  const search = toAddress(filters, 'open', {
    priority: filters.priorities,
    category: filters.categoryIds,
  })
  if (filters.layout === 'board') search.set('layout', 'board')
  return search
}

const toTaskRequest = (filters: TaskFilters, viewQuery: Record<string, string>) =>
  toRequest(filters, viewQuery, {
    priority: filters.priorities,
    categoryId: filters.categoryIds,
  })

export const filtersToQuery = (filters: TaskFilters) =>
  toTaskRequest(filters, VIEWS[filters.view].query)

export const archiveQuery = (filters: TaskFilters) =>
  toTaskRequest(filters, { archived: 'true', ...NEWEST })

/** The most open tasks a column shows. The API sends no more than this at once. */
const COLUMN_SIZE = 100

/** One column of the board. Finished work piles up, so that column has only the newest. */
export function columnQuery(filters: TaskFilters, status: TaskStatus) {
  const isDone = status === 'completed'
  const query = toTaskRequest(filters, {
    ...BOARD_VIEWS[filters.view]?.query,
    status,
    ...(isDone && NEWEST),
  })
  query.set('limit', String(isDone ? PAGE_SIZE : COLUMN_SIZE))
  query.set('offset', '0')
  return query
}
