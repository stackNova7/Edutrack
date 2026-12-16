import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  bandsOf,
  goalsUnderWay,
  monthChoices,
  nowSummary,
  progressLabel,
  timeLabel,
} from '@/features/goals/goal-periods'
import type { Goal } from '@/lib/types'

// Labels follow the reader's English, so pin one.
beforeEach(() => vi.stubGlobal('navigator', { language: 'en-GB' }))
afterEach(() => vi.unstubAllGlobals())

const today = '2026-12-16'
const december = { kind: 'month', month: '2026-12', startsOn: '2026-12-01', endsOn: '2026-12-31' }
const spring = {
  kind: 'semester',
  semesterId: 's1',
  name: 'Spring 2027',
  startsOn: '2027-01-04',
  endsOn: '2027-05-21',
}

const goal = (title: string, more: Partial<Goal> = {}): Goal => ({
  id: title,
  title,
  period: december as Goal['period'],
  measure: { kind: 'milestones' },
  milestones: [],
  progress: { done: 0, total: 0, percent: 0 },
  status: 'active',
  ...more,
})

const books = (current: number, unit: string | null = 'books') =>
  goal('Read', {
    measure: { kind: 'number', target: 12, current, unit },
    progress: { done: current, total: 12, percent: Math.floor((current / 12) * 100) },
  })

describe('how a goal reads', () => {
  it('counts milestones or the number, in its own unit', () => {
    expect(progressLabel(goal('Project'))).toBe('No milestones yet')
    expect(progressLabel(goal('Project', { progress: { done: 1, total: 1, percent: 100 } }))).toBe(
      '1 of 1 milestone',
    )
    expect(progressLabel(goal('Project', { progress: { done: 2, total: 5, percent: 40 } }))).toBe(
      '2 of 5 milestones',
    )
    expect(progressLabel(books(4.5))).toBe('4.5 of 12 books')
    expect(progressLabel(books(1200, null))).toBe('1,200 of 12')
  })

  it('says how long is left, and an ended goal says what it reached', () => {
    expect(timeLabel(goal('A'), today)).toBe('16 days left')
    expect(timeLabel(goal('A'), '2026-12-31')).toBe('Last day today')
    expect(timeLabel(goal('A', { status: 'reached' }), today)).toBe('Reached')
    expect(
      timeLabel(
        goal('A', { status: 'ended', progress: { done: 3, total: 5, percent: 60 } }),
        today,
      ),
    ).toBe('Ended at 60%')
    expect(
      timeLabel(goal('A', { status: 'upcoming', period: spring as Goal['period'] }), today),
    ).toBe('Starts 4 January')
  })
})

describe('grouping goals', () => {
  const november = {
    kind: 'month',
    month: '2026-11',
    startsOn: '2026-11-01',
    endsOn: '2026-11-30',
  } as Goal['period']
  const october = { ...november, month: '2026-10', startsOn: '2026-10-01', endsOn: '2026-10-31' }
  const goals = [
    goal('October', { period: october as Goal['period'], status: 'ended' }),
    goal('November', { period: november, status: 'ended' }),
    goal('December', { status: 'reached' }),
    goal('Also December'),
    goal('Spring', { period: spring as Goal['period'], status: 'upcoming' }),
  ]

  it('puts each month or semester in now, coming up or earlier, the latest first', () => {
    const bands = bandsOf(goals, today)
    expect(bands.now.map(({ name, goals }) => [name, goals.length])).toEqual([['December 2026', 2]])
    expect(bands.later.map(({ name }) => name)).toEqual(['Spring 2027'])
    expect(bands.earlier.map(({ name }) => name)).toEqual(['November 2026', 'October 2026'])
    expect(nowSummary(bands)).toBe('1 of 2 reached')
    expect(nowSummary(bandsOf([goal('Done', { status: 'reached' })], today))).toBe(
      'All reached so far.',
    )
    expect(nowSummary(bandsOf([], today))).toBeUndefined()
  })

  it('shows the goals under way, ending soonest first', () => {
    const term = { ...spring, startsOn: '2026-08-03', endsOn: '2026-12-18' } as Goal['period']
    const underWay = goalsUnderWay([...goals, goal('Term', { period: term })])
    expect(underWay.map(({ title }) => title)).toEqual(['Term', 'Also December'])
  })
})

it('offers a year of months either side, and keeps one further away', () => {
  const months = monthChoices(today)
  expect(months).toHaveLength(25)
  expect(months[0]).toBe('2025-12')
  expect(months.at(-1)).toBe('2027-12')
  expect(monthChoices(today, '2024-03')[0]).toBe('2024-03')
})
