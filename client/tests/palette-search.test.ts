import { describe, expect, it } from 'vitest'
import {
  bestFirst,
  foundIn,
  matches,
  searchQuery,
  sharedView,
  stillFitting,
} from '@/app/palette-search'

const thing = (title: string, status = 'todo') => ({ title, status })
const isDone = ({ status }: { status: string }) => status === 'completed'
const titles = (things: { title: string }[]) => things.map(({ title }) => title)

describe('matching pages and actions by name', () => {
  it('finds a name by the start of its words, in any order and case', () => {
    expect(matches('my ta', 'My Tasks')).toBe(true)
    expect(matches('TASKS my', 'My Tasks')).toBe(true)
    expect(matches('struct', 'Data Structures')).toBe(true)
  })

  it('needs every typed word, from its start', () => {
    expect(matches('my calendar', 'My Tasks')).toBe(false)
    expect(matches('asks', 'My Tasks')).toBe(false)
  })

  it('reads names in other scripts and with signs in them', () => {
    expect(matches('गणि', 'गणित अभ्यास')).toBe(true)
    expect(matches('c', 'Programming in C++')).toBe(true)
  })

  it('matches nothing when there is no word to look for', () => {
    expect(matches('', 'My Tasks')).toBe(false)
    expect(matches(' + ', 'My Tasks')).toBe(false)
  })
})

describe('search results', () => {
  it('asks the API for the text as it is, last changed first', () => {
    const query = searchQuery('lab & report')
    expect(query.get('q')).toBe('lab & report')
    expect(query.get('sort')).toBe('updated')
    expect(query.get('order')).toBe('desc')
  })

  it('puts titles before notes, and open work before finished work', () => {
    const found = [
      thing('Email the professor'),
      thing('Physics quiz', 'completed'),
      thing('Print physics manual'),
      thing('Physics notes'),
    ]
    expect(titles(bestFirst(found, 'physics', isDone))).toEqual([
      'Print physics manual',
      'Physics notes',
      'Physics quiz',
      'Email the professor',
    ])
  })

  it('shows five at most', () => {
    const found = Array.from({ length: 12 }, (_, index) => thing(`Chapter ${index}`))
    expect(titles(bestFirst(found, 'chapter', isDone))).toEqual([
      'Chapter 0',
      'Chapter 1',
      'Chapter 2',
      'Chapter 3',
      'Chapter 4',
    ])
  })

  it('keeps only the old results that fit the new text', () => {
    const found = [thing('Graph paper'), thing('Graph traversal'), thing('Email the professor')]
    expect(titles(stillFitting(found, 'graph t'))).toEqual(['Graph traversal'])
  })

  it('says where the text is when the title does not have it', () => {
    expect(foundIn({ title: 'Physics quiz' }, 'PHYS')).toBeUndefined()
    expect(foundIn({ title: 'Email the professor' }, 'physics')).toBe('Found in its notes')
    expect(foundIn({ title: 'Essay', instructions: 'Use the library' }, 'library')).toBe(
      'Found in its instructions',
    )
  })

  it('opens every result on the tab that has them', () => {
    expect(sharedView([thing('a', 'completed'), thing('b', 'completed')])).toEqual({ view: 'done' })
    expect(sharedView([thing('a', 'submitted')])).toEqual({ view: 'submitted' })
    expect(sharedView([thing('a', 'completed'), thing('b')])).toEqual({})
  })
})
