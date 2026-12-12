import {
  type ListFilters,
  readBasics,
  splitIds,
  splitList,
  toAddress,
  toRequest,
  type Views,
} from '@/lib/list-filters'
import type { TaskPriority } from '@/lib/types'
import { PRIORITIES } from './labels'

const OPEN = 'todo,in_progress'

export const VIEWS = {
  open: { label: 'Open', query: { status: OPEN } },
  today: { label: 'Today', query: { status: OPEN, view: 'today' } },
  week: { label: 'Next 7 days', query: { status: OPEN, view: 'upcoming', days: '7' } },
  late: { label: 'Late', query: { view: 'overdue' } },
  done: { label: 'Done', query: { status: 'completed', sort: 'updated', order: 'desc' } },
} as const satisfies Views<string>

export type View = keyof typeof VIEWS

export interface TaskFilters extends ListFilters<View> {
  priorities: TaskPriority[]
  categoryIds: string[]
}

export function readFilters(search: URLSearchParams): TaskFilters {
  const priorities = splitList(search.get('priority'))
  return {
    ...readBasics<View>(search, VIEWS, 'open'),
    priorities: PRIORITIES.filter((priority) => priorities.includes(priority)),
    categoryIds: splitIds(search.get('category')),
  }
}

export const filtersToSearch = (filters: TaskFilters) =>
  toAddress(filters, 'open', { priority: filters.priorities, category: filters.categoryIds })

export const filtersToQuery = (filters: TaskFilters) =>
  toRequest(filters, VIEWS[filters.view].query, {
    priority: filters.priorities,
    categoryId: filters.categoryIds,
  })
