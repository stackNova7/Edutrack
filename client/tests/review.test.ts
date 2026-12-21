import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  focusFor,
  lookBack,
  moveChoices,
  readWeek,
  snippet,
  toAddress,
  weekName,
} from '@/features/review/review-view'
import type { Analytics, WeeklyReview } from '@/lib/types'

beforeEach(() => vi.stubGlobal('navigator', { language: 'en-GB' }))
afterEach(() => vi.unstubAllGlobals())

// Wednesday 16 December 2026: this week starts on Monday 14, last week on Monday 7.
const TODAY = '2026-12-16'

const review = (weekOf: string, notes: Partial<WeeklyReview> = {}): WeeklyReview => ({
  weekOf,
  wentWell: '',
  toChange: '',
  nextFocus: '',
  updatedAt: '2026-12-14T10:00:00.000Z',
  ...notes,
})

describe('the week being reviewed', () => {
  it('opens on the week that just ended', () => {
    expect(readWeek(new URLSearchParams(''), TODAY, 'mon')).toBe('2026-12-07')
    expect(readWeek(new URLSearchParams(''), TODAY, 'sun')).toBe('2026-12-06')
    expect(toAddress('2026-12-07', TODAY, 'mon').toString()).toBe('')
  })

  it('takes any day of a week, but never a week that hasn’t started', () => {
    expect(readWeek(new URLSearchParams('date=2026-11-26'), TODAY, 'mon')).toBe('2026-11-23')
    expect(readWeek(new URLSearchParams('date=2026-12-30'), TODAY, 'mon')).toBe('2026-12-14')
    expect(readWeek(toAddress('2026-12-14', TODAY, 'mon'), TODAY, 'mon')).toBe('2026-12-14')
  })

  it('names the week', () => {
    expect(weekName('2026-12-14', TODAY, 'mon')).toBe('This week')
    expect(weekName('2026-12-07', TODAY, 'mon')).toBe('Last week')
    expect(weekName('2026-11-30', TODAY, 'mon')).toBe('The week of Monday 30 November')
  })
})

describe('the review', () => {
  it('offers today and the six days after it to move work to', () => {
    const choices = moveChoices(TODAY)
    expect(choices).toHaveLength(7)
    expect(choices.slice(0, 3).map((choice) => choice.label)).toEqual([
      'Today',
      'Tomorrow',
      'Fri 18 Dec',
    ])
    expect(choices.at(-1)?.date).toBe('2026-12-22')
  })

  it('shows the focus set in the week before’s review', () => {
    const reviews = [review('2026-12-07', { nextFocus: 'Essay draft' }), review('2026-11-30')]
    expect(focusFor('2026-12-14', reviews)).toBe('Essay draft')
    expect(focusFor('2026-12-07', reviews)).toBeNull()
  })

  it('sums habits and leaves out what nothing asked for', () => {
    const numbers = lookBack({
      completed: { total: 3, tasks: 3, academicItems: 0 },
      due: { total: 0, completed: 0, percent: null },
      time: { plannedMinutes: 60, plannedDoneMinutes: 0, trackedMinutes: 30 },
      habits: [
        { id: 'a', name: 'Read', done: 2, expected: 3, percent: 66 },
        { id: 'b', name: 'Run', done: 1, expected: 2, percent: 50 },
      ],
    } as unknown as Analytics)
    expect(numbers).toMatchObject({ finished: 3, due: null, habits: { kept: 3, asked: 5 } })
  })

  it('lists a review by its focus, or its first note', () => {
    expect(snippet(review('2026-12-07', { wentWell: 'Lab\nand more', nextFocus: '' }))).toBe('Lab')
    expect(snippet(review('2026-12-07', { wentWell: 'Lab', nextFocus: 'Essay' }))).toBe('Essay')
    expect(snippet(review('2026-12-07', { toChange: 'x'.repeat(120) }))).toHaveLength(90)
  })
})
