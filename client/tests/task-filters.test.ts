import { describe, expect, it } from 'vitest'
import {
  archiveQuery,
  columnQuery,
  filtersToQuery,
  filtersToSearch,
  readFilters,
  type TaskFilters,
} from '@/features/tasks/task-filters'
import { PAGE_SIZE } from '@/lib/list-filters'

const read = (address: string) => readFilters(new URLSearchParams(address))

const COLLEGE = '01a26bfb-2d4a-7416-bb76-c2e90543fef0'
const CODING = '01a26bfb-2d4a-7416-bb76-c2e90543fef1'

const everything: TaskFilters = {
  layout: 'list',
  view: 'week',
  text: 'lab & report',
  priorities: ['urgent', 'high'],
  categoryIds: [COLLEGE, CODING],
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
    expect(read('view=nonsense&priority=huge,high&category=bad&page=-2')).toEqual({
      layout: 'list',
      view: 'open',
      text: '',
      priorities: ['high'],
      categoryIds: [],
      page: 1,
    })
    // Names every object has are not views.
    expect(read('view=constructor').view).toBe('open')
    expect(read('page=1.5').page).toBe(1)
    expect(read('layout=gantt').layout).toBe('list')
  })

  it('keeps the board in the address, with its own views', () => {
    const board = read('layout=board&view=week')
    expect(board).toMatchObject({ layout: 'board', view: 'week' })
    expect(read(filtersToSearch(board).toString())).toEqual(board)
    // The board shows late and done tasks in its columns, so it has no views for them.
    expect(read('layout=board&view=done').view).toBe('open')
    expect(read('layout=board&view=late').view).toBe('open')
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
      categoryId: `${COLLEGE},${CODING}`,
      limit: String(PAGE_SIZE),
      offset: String(2 * PAGE_SIZE),
    })
  })

  it('asks for archived tasks, the latest change first', () => {
    expect(Object.fromEntries(archiveQuery(read('q=lab&page=2')))).toEqual({
      archived: 'true',
      sort: 'updated',
      order: 'desc',
      q: 'lab',
      limit: String(PAGE_SIZE),
      offset: String(PAGE_SIZE),
    })
  })

  it('asks for one column of the board at a time, with the same filters', () => {
    const board = read('layout=board&view=today&priority=high&page=4')
    expect(Object.fromEntries(columnQuery(board, 'in_progress'))).toEqual({
      status: 'in_progress',
      view: 'today',
      priority: 'high',
      limit: '100',
      offset: '0',
    })
    expect(Object.fromEntries(columnQuery(board, 'completed'))).toEqual({
      status: 'completed',
      view: 'today',
      sort: 'updated',
      order: 'desc',
      priority: 'high',
      limit: String(PAGE_SIZE),
      offset: '0',
    })
  })
})
