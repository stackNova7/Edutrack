import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  dayTally,
  habitsForToday,
  monthSummary,
  shadeOf,
  stepMonth,
  stepWeek,
  streakLabels,
  todaySummary,
  weekLabel,
  weekTitle,
} from '@/features/habits/habit-days'
import { addDays } from '@/lib/dates'
import type { Habit } from '@/lib/types'

// Labels follow the reader's English, so pin one.
beforeEach(() => vi.stubGlobal('navigator', { language: 'en-GB' }))
afterEach(() => vi.unstubAllGlobals())

// A Wednesday, in the week of Monday 14 December.
const today = '2026-12-16'
const weekOf = (monday: string) => Array.from({ length: 7 }, (_, index) => addDays(monday, index))
const thisWeek = weekOf('2026-12-14')
const december = Array.from({ length: 31 }, (_, index) => addDays('2026-12-01', index))

const habit = (name: string, more: Partial<Habit> = {}): Habit => ({
  id: name,
  name,
  target: null,
  days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
  timesPerWeek: null,
  startsOn: '2026-12-01',
  streak: { unit: 'day', current: 0, best: 0 },
  checkIns: [],
  ...more,
})

const gym = (checkIns: string[], timesPerWeek = 3) =>
  habit('Gym', { days: [], timesPerWeek, checkIns })

const names = (habits: Habit[]) => habits.map(({ name }) => name)

describe('weekLabel', () => {
  it('counts the chosen days that were done', () => {
    const read = habit('Read', {
      days: ['mon', 'wed', 'fri'],
      checkIns: ['2026-12-14', '2026-12-15'],
    })
    // Tuesday wasn't a chosen day.
    expect(weekLabel(read, thisWeek, true)).toBe('1 of 3 this week')
  })

  it('leaves out the days before a habit was added', () => {
    const late = habit('Read', { startsOn: '2026-12-18' })
    expect(weekLabel(late, thisWeek, true)).toBe('0 of 3 this week')
    expect(weekLabel(late, weekOf('2026-12-07'), false)).toBeUndefined()
  })

  it('says how often when that is more than was asked', () => {
    expect(weekLabel(gym(['2026-12-14', '2026-12-15']), thisWeek, true)).toBe('2 of 3 this week')
    expect(weekLabel(gym(['2026-12-14', '2026-12-15'], 1), thisWeek, false)).toBe(
      '2 times that week',
    )
  })
})

describe('streakLabels', () => {
  it('leaves out whatever is zero', () => {
    expect(streakLabels({ unit: 'day', current: 0, best: 0 })).toEqual([])
    expect(streakLabels({ unit: 'day', current: 0, best: 4 })).toEqual(['Best streak: 4 days'])
  })

  it('names the best one only once', () => {
    expect(streakLabels({ unit: 'week', current: 1, best: 3 })).toEqual([
      'Streak: 1 week',
      'Best: 3 weeks',
    ])
    expect(streakLabels({ unit: 'day', current: 6, best: 6 })).toEqual([
      'Streak: 6 days, your best',
    ])
    expect(streakLabels({ unit: 'day', current: 1, best: 1 })).toEqual(['Streak: 1 day'])
  })
})

describe('a day’s shade', () => {
  it('grows with the share that was done', () => {
    expect(shadeOf({ done: 0, counted: 4 })).toBe(0)
    expect(shadeOf({ done: 1, counted: 4 })).toBe(1)
    expect(shadeOf({ done: 2, counted: 4 })).toBe(2)
    expect(shadeOf({ done: 4, counted: 4 })).toBe(3)
    expect(shadeOf({ done: 0, counted: 0 })).toBe(0)
  })

  it('never counts a rest day against a number of times a week', () => {
    const read = habit('Read', { checkIns: [today] })
    expect(dayTally([read, gym([])], today)).toEqual({ done: 1, counted: 1 })
    expect(dayTally([read, gym([today])], today)).toEqual({ done: 2, counted: 2 })
  })

  it('counts a check-in on a day that wasn’t chosen', () => {
    const mondays = habit('Read', { days: ['mon'], checkIns: [today] })
    expect(dayTally([mondays], today)).toEqual({ done: 1, counted: 1 })
  })
})

describe('todaySummary', () => {
  it('says how far today is', () => {
    const read = habit('Read', { checkIns: [today] })
    expect(todaySummary([read, habit('Write')], today)).toBe('1 of 2 done today')
    expect(todaySummary([read], today)).toBe('All done for today.')
    expect(todaySummary([habit('Read', { days: ['mon'] })], today)).toBe('Nothing planned today.')
  })

  it('says nothing while what is open could be done on another day', () => {
    expect(todaySummary([gym([])], today)).toBeUndefined()
  })
})

describe('habitsForToday', () => {
  it('keeps what is planned, done, or still short of its number this week', () => {
    const habits = [
      habit('Planned'),
      habit('Another day', { days: ['mon'] }),
      habit('Done anyway', { days: ['mon'], checkIns: [today] }),
      { ...gym(['2026-12-14']), name: 'Short' },
      { ...gym(['2026-12-14'], 1), name: 'Reached' },
      { ...gym([today], 1), name: 'Reached today' },
    ]
    expect(names(habitsForToday(habits, thisWeek, today))).toEqual([
      'Planned',
      'Done anyway',
      'Short',
      'Reached today',
    ])
  })
})

describe('monthSummary', () => {
  it('counts one habit against the days it was meant for, up to today', () => {
    const read = habit('Read', { checkIns: ['2026-12-01', '2026-12-02'] })
    expect(monthSummary([read], december, today)).toBe('Done on 2 of 16 days so far')
    expect(monthSummary([read], december, '2027-01-05')).toBe('Done on 2 of 31 days')
  })

  it('adds up the check-ins of several', () => {
    const read = habit('Read', { checkIns: ['2026-12-01'] })
    expect(monthSummary([read, gym(['2026-12-02'])], december, today)).toBe('2 check-ins so far')
    expect(monthSummary([gym(['2026-12-02'])], december, '2027-01-05')).toBe('1 check-in')
    expect(monthSummary([gym([])], december, today)).toBe('No check-ins yet')
    expect(monthSummary([gym([])], december, '2027-01-05')).toBe('No check-ins')
  })
})

describe('moving between weeks and months', () => {
  it('names the week', () => {
    expect(weekTitle(thisWeek, today)).toBe('This week')
    expect(weekTitle(weekOf('2026-12-07'), today)).toBe('Last week')
    expect(weekTitle(weekOf('2026-11-30'), today)).not.toMatch(/week/)
  })

  it('never goes past today', () => {
    expect(stepWeek('2026-12-07', -1, today)).toBe('2026-11-30')
    expect(stepWeek('2026-12-11', 1, today)).toBe(today)
    expect(stepMonth(today, -1, today)).toBe('2026-11-30')
    expect(stepMonth('2026-10-31', 1, today)).toBe('2026-11-30')
    expect(stepMonth('2026-11-30', 1, today)).toBe(today)
  })
})
