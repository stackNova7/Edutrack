import {
  type ListFilters,
  readBasics,
  splitIds,
  splitList,
  toAddress,
  toRequest,
  type Views,
} from '@/lib/list-filters'
import type { AcademicType } from '@/lib/types'
import { TYPES } from './labels'

const OPEN = 'todo,in_progress'

export const VIEWS = {
  open: { label: 'Open', query: { status: OPEN } },
  today: { label: 'Today', query: { status: OPEN, view: 'today' } },
  week: { label: 'Next 7 days', query: { status: OPEN, view: 'upcoming', days: '7' } },
  late: { label: 'Late', query: { view: 'overdue' } },
  submitted: { label: 'Handed in', query: { status: 'submitted', sort: 'completed' } },
  done: { label: 'Completed', query: { status: 'completed', sort: 'completed' } },
} as const satisfies Views<string>

export type View = keyof typeof VIEWS

export interface ItemFilters extends ListFilters<View> {
  types: AcademicType[]
  /** Subject ids, and 'none' for coursework without a subject. */
  subjectIds: string[]
}

export function readFilters(search: URLSearchParams): ItemFilters {
  const types = splitList(search.get('type'))
  return {
    ...readBasics<View>(search, VIEWS, 'open'),
    types: TYPES.filter((type) => types.includes(type)),
    subjectIds: splitIds(search.get('subject')),
  }
}

export const filtersToSearch = (filters: ItemFilters) =>
  toAddress(filters, 'open', { type: filters.types, subject: filters.subjectIds })

export const filtersToQuery = (filters: ItemFilters) =>
  toRequest(filters, VIEWS[filters.view].query, {
    type: filters.types,
    subjectId: filters.subjectIds,
  })
