import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  bucketsOf,
  periodName,
  periodOf,
  periodSummary,
  readAnalytics,
  stepFrom,
  toAddress,
  totalOf,
} from '@/features/analytics/analytics-view'
import type { Analytics, AnalyticsDay } from '@/lib/types'

beforeEach(() => vi.stubGlobal('navigator', { language: 'en-GB' }))
afterEach(() => vi.unstubAllGlobals())

// Wednesday 16 December 2026.
const TODAY = '2026-12-16'

const day = (date: string, more: Partial<AnalyticsDay> = {}): AnalyticsDay => ({
  date,
  completed: 0,
  plannedMinutes: 0,
  plannedDoneMinutes: 0,
  trackedMinutes: 0,
  ...more,
})

describe('the analytics address', () => {
  it('opens on this week and keeps only what it knows', () => {
    expect(readAnalytics(new URLSearchParams(''), TODAY)).toEqual({ view: 'week', date: TODAY })
    expect(readAnalytics(new URLSearchParams('view=year&date=nope'), TODAY)).toEqual({
      view: 'week',
      date: TODAY,
    })
    const month = { view: 'month', date: '2026-11-03' } as const
    expect(readAnalytics(toAddress(month, TODAY), TODAY)).toEqual(month)
    expect(toAddress({ view: 'week', date: TODAY }, TODAY).toString()).toBe('')
  })

  it('adds up a whole week or a whole month', () => {
    expect(periodOf({ view: 'week', date: TODAY }, 'mon')).toEqual({
      from: '2026-12-14',
      to: '2026-12-20',
    })
    expect(periodOf({ view: 'week', date: TODAY }, 'sun')).toEqual({
      from: '2026-12-13',
      to: '2026-12-19',
    })
    expect(periodOf({ view: 'month', date: '2027-02-10' }, 'mon')).toEqual({
      from: '2027-02-01',
      to: '2027-02-28',
    })
  })

  it('steps a week or a month, landing on today in the current month', () => {
    expect(stepFrom({ view: 'week', date: TODAY }, -1, TODAY)).toBe('2026-12-09')
    expect(stepFrom({ view: 'month', date: '2026-11-20' }, 1, TODAY)).toBe(TODAY)
    expect(stepFrom({ view: 'month', date: TODAY }, -1, TODAY)).toBe('2026-11-01')
  })

  it('names the period in words', () => {
    expect(periodName({ view: 'week', date: TODAY }, 'mon', TODAY)).toBe('this week')
    expect(periodName({ view: 'week', date: '2026-12-08' }, 'mon', TODAY)).toBe('last week')
    expect(periodName({ view: 'week', date: '2026-11-04' }, 'mon', TODAY)).toBe(
      'the week of Monday 2 November',
    )
    expect(periodName({ view: 'month', date: '2026-11-04' }, 'mon', TODAY)).toBe('last month')
    expect(periodName({ view: 'month', date: '2026-09-04' }, 'mon', TODAY)).toBe('September 2026')
  })
})

describe('the bars', () => {
  it('has one bar a day in a week', () => {
    const days = ['2026-12-14', '2026-12-15', '2026-12-16'].map((date) => day(date))
    const buckets = bucketsOf(days, 'week', 'mon', TODAY)
    expect(buckets.map((bucket) => bucket.label)).toEqual(['Mon', 'Tue', 'Wed'])
    expect(buckets.map((bucket) => bucket.isCurrent)).toEqual([false, false, true])
    expect(buckets[2]?.name).toBe('Wednesday 16 December')
  })

  it('has one bar a week in a month, cut to the month’s own days', () => {
    // December 2026 starts on a Tuesday and ends on a Thursday.
    const days = Array.from({ length: 31 }, (_, index) =>
      day(`2026-12-${String(index + 1).padStart(2, '0')}`, { completed: 1, trackedMinutes: 30 }),
    )
    const buckets = bucketsOf(days, 'month', 'mon', TODAY)
    expect(buckets.map((bucket) => bucket.label)).toEqual([
      '1–6',
      '7–13',
      '14–20',
      '21–27',
      '28–31',
    ])
    expect(buckets.map((bucket) => bucket.isCurrent)).toEqual([false, false, true, false, false])
    expect(buckets.map((bucket) => totalOf(bucket.days, 'completed'))).toEqual([6, 7, 7, 7, 4])
    expect(totalOf(buckets[4]?.days ?? [], 'trackedMinutes')).toBe(120)
  })
})

describe('the summary line', () => {
  const summary = (completed: number, trackedMinutes: number) =>
    periodSummary({
      completed: { total: completed, tasks: completed, academicItems: 0 },
      time: { plannedMinutes: 0, plannedDoneMinutes: 0, trackedMinutes },
    } as Analytics)

  it('says what was finished and tracked', () => {
    expect(summary(0, 0)).toBe('Nothing finished, no time tracked.')
    expect(summary(1, 95)).toBe('1 thing finished, 1 h 35 min tracked.')
  })
})
