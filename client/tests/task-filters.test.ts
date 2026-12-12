import { describe, expect, it } from 'vitest'
import {
  filtersToQuery,
  filtersToSearch,
  PAGE_SIZE,
  readFilters,
  type TaskFilters,
} from '@/features/tasks/task-filters'

const read = (address: string) => readFilters(new URLSearchParams(address))

const everything: TaskFilters = {
  view: 'week',
  text: 'lab & report',
  priorities: ['urgent', 'high'],
  categoryIds: ['a', 'b'],
  page: 3,
}

describe('task filters in the page address', () => {
  it('reads back exactly what it wrote', () => {
    const filters = read(filtersToSearch(everything).toString())
    expect(filters).toEqual({
      ...everything,
      priorities: expect.arrayContaining(everything.priorities) as unknown,
    })
    expect(filters.priorities).toHaveLength(2)
  })

  it('keeps the plain list at /tasks', () => {
    expect(filtersToSearch(read('')).toString()).toBe('')
  })

  it('ignores anything it doesn’t know', () => {
    expect(read('view=nonsense&priority=huge,high&page=-2')).toEqual({
      view: 'open',
      text: '',
      priorities: ['high'],
      categoryIds: [],
      page: 1,
    })
    // Names every object has are not views.
    expect(read('view=constructor').view).toBe('open')
    expect(read('page=1.5').page).toBe(1)
  })
})

describe('task filters sent to the API', () => {
  it('asks for open tasks by default', () => {
    expect(Object.fromEntries(filtersToQuery(read('')))).toEqual({
      status: 'todo,in_progress',
      limit: String(PAGE_SIZE),
      offset: '0',
    })
  })

  it('combines the view, search, filters and page', () => {
    expect(Object.fromEntries(filtersToQuery({ ...everything, text: '  lab ' }))).toEqual({
      status: 'todo,in_progress',
      view: 'upcoming',
      days: '7',
      q: 'lab',
      priority: 'urgent,high',
      categoryId: 'a,b',
      limit: String(PAGE_SIZE),
      offset: String(2 * PAGE_SIZE),
    })
  })
})
