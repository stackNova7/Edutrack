import { describe, expect, it } from 'vitest'
import { draftOf, repeatOf, repeatProblem, repeatWord } from '@/features/tasks/repeat'
import type { TaskRepeat } from '@/lib/types'

// A Monday and the Thursday after it.
const MONDAY = '2026-12-21'
const THURSDAY = '2026-12-24'
const never = draftOf(null)

describe('filling in a repeat', () => {
  it('follows the due date until a day is picked', () => {
    const weekly = { ...never, every: 'week' as const }
    expect(repeatOf(weekly, MONDAY)).toEqual({ every: 'week', days: ['mon'], until: null })
    expect(repeatOf(weekly, THURSDAY)).toEqual({ every: 'week', days: ['thu'], until: null })
    expect(repeatOf({ ...weekly, days: ['fri'] }, MONDAY)).toMatchObject({ days: ['fri'] })

    const monthly = { ...never, every: 'month' as const }
    expect(repeatOf(monthly, MONDAY)).toEqual({ every: 'month', day: 21, until: null })
    expect(repeatOf(never, MONDAY)).toBeNull()
  })

  it('keeps a saved repeat when only the due date moves', () => {
    const saved: TaskRepeat[] = [
      { every: 'week', days: ['mon', 'wed'], until: '2027-01-31' },
      { every: 'month', day: 31, until: null },
    ]
    for (const repeat of saved) expect(repeatOf(draftOf(repeat), THURSDAY)).toEqual(repeat)
  })

  it('needs a day, and a last day that isn’t before the due date', () => {
    const weekly = { ...never, every: 'week' as const }
    expect(repeatProblem({ ...weekly, days: [] }, MONDAY)).toBe('Choose at least one day.')
    expect(repeatProblem({ ...weekly, until: '2026-12-20' }, MONDAY)).toContain('last day')
    expect(repeatProblem({ ...weekly, until: MONDAY }, MONDAY)).toBeUndefined()
    expect(repeatProblem({ ...never, until: '2026-12-20' }, MONDAY)).toBeUndefined()
  })
})

describe('the word on a task', () => {
  const weekly: TaskRepeat = { every: 'week', days: ['mon'], until: null }

  it('says how often an open task repeats', () => {
    expect(repeatWord({ repeat: weekly, status: 'todo' })).toBe('Weekly')
    expect(repeatWord({ repeat: { every: 'month', day: 1, until: null }, status: 'todo' })).toBe(
      'Monthly',
    )
    const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
    expect(repeatWord({ repeat: { ...weekly, days: [...days] }, status: 'todo' })).toBe('Daily')
  })

  it('says nothing once it’s done, or when it doesn’t repeat', () => {
    expect(repeatWord({ repeat: weekly, status: 'completed' })).toBeNull()
    expect(repeatWord({ repeat: null, status: 'todo' })).toBeNull()
  })
})
