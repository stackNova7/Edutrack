import { describe, expect, it } from 'vitest'
import {
  filtersToQuery,
  filtersToSearch,
  type ItemFilters,
  readFilters,
} from '@/features/academics/item-filters'
import { onlyChoice, PAGE_SIZE } from '@/lib/list-filters'

const DBMS = '01a26bfb-68f7-732b-9bb1-21d365f74d40'
const OS = '01a26bfc-6b7a-7219-9e20-e280aecda682'
const read = (address: string) => readFilters(new URLSearchParams(address))

const everything: ItemFilters = {
  view: 'submitted',
  text: 'lab & report',
  types: ['assignment', 'lab_record'],
  subjectIds: [DBMS, 'none'],
  page: 2,
}

describe('coursework filters in the page address', () => {
  it('reads back exactly what it wrote', () => {
    expect(read(filtersToSearch(everything).toString())).toEqual(everything)
  })

  it('keeps the plain list at /academics', () => {
    expect(filtersToSearch(read('')).toString()).toBe('')
  })

  it('ignores anything the API would refuse', () => {
    expect(read(`view=nope&type=essay,exam&subject=bad,${OS}&page=x`)).toEqual({
      view: 'open',
      text: '',
      types: ['exam'],
      subjectIds: [OS],
      page: 1,
    })
  })
})

describe('coursework filters sent to the API', () => {
  it('asks for handed-in work newest first', () => {
    expect(Object.fromEntries(filtersToQuery(everything))).toEqual({
      status: 'submitted',
      sort: 'completed',
      q: 'lab & report',
      type: 'assignment,lab_record',
      subjectId: `${DBMS},none`,
      limit: String(PAGE_SIZE),
      offset: String(PAGE_SIZE),
    })
  })

  it('leaves what counts as late to the API, which knows that exams never are', () => {
    const query = filtersToQuery(read('view=late'))
    expect(query.get('view')).toBe('overdue')
    expect(query.has('status')).toBe(false)
  })
})

describe('what something new starts with', () => {
  const only = (address: string) => onlyChoice(new URLSearchParams(address), 'subject')

  it('is the one subject the list is narrowed to', () => {
    expect(only(`subject=${DBMS}`)).toBe(DBMS)
  })

  it('is nothing when there are several, none or a broken one', () => {
    expect(only(`subject=${DBMS},${OS}`)).toBeUndefined()
    expect(only('subject=none')).toBeUndefined()
    expect(only('subject=bad')).toBeUndefined()
    expect(only('')).toBeUndefined()
  })
})
