import { describe, expect, it } from 'vitest'
import { WEEKDAYS } from '../src/lib/time-zones.js'
import { streakOf } from '../src/modules/habits/streaks.js'

// 14 December 2026 is a Monday, and "today" is Wednesday 16 December unless a test says otherwise.
const december = (...days: number[]) => days.map((day) => `2026-12-${String(day).padStart(2, '0')}`)
const TODAY = '2026-12-16'

const daily = (checkIns: string[], startsOn = '2026-12-01') => ({
  days: [...WEEKDAYS],
  timesPerWeek: null,
  startsOn,
  checkIns,
})
const monWedFri = (checkIns: string[]) => ({
  ...daily(checkIns),
  days: ['mon', 'wed', 'fri'] as const satisfies (typeof WEEKDAYS)[number][],
})
const weekly = (timesPerWeek: number, checkIns: string[], startsOn = '2026-11-30') => ({
  days: [],
  timesPerWeek,
  startsOn,
  checkIns,
})

describe('streaks on chosen days', () => {
  it('counts the days in a row up to today, and keeps the best run', () => {
    expect(streakOf(daily(december(2, 3, 4, 5, 15, 16)), TODAY, 'mon')).toEqual({
      unit: 'day',
      current: 2,
      best: 4,
    })
  })

  it('leaves a streak standing while today is still open', () => {
    expect(streakOf(daily(december(13, 14, 15)), TODAY, 'mon')).toMatchObject({ current: 3 })
    expect(streakOf(daily(december(13, 14)), TODAY, 'mon')).toMatchObject({ current: 0, best: 2 })
  })

  it('skips the days it isn’t for', () => {
    const habit = monWedFri(december(7, 9, 11, 14, 16))
    expect(streakOf(habit, TODAY, 'mon')).toMatchObject({ current: 5, best: 5 })
    // Today is a Thursday: nothing to do, so nothing changes.
    expect(streakOf(habit, '2026-12-17', 'mon')).toMatchObject({ current: 5 })
  })

  it('does not count a check-in on another day', () => {
    expect(streakOf(monWedFri(december(14, 15, 16)), TODAY, 'mon')).toMatchObject({ current: 2 })
  })

  it('counts check-ins from before the habit was added', () => {
    const habit = daily(december(14, 15, 16), TODAY)
    expect(streakOf(habit, TODAY, 'mon')).toMatchObject({ current: 3, best: 3 })
  })

  it('starts at zero', () => {
    expect(streakOf(daily([], TODAY), TODAY, 'mon')).toEqual({ unit: 'day', current: 0, best: 0 })
  })

  it('runs on across a new year and a leap day', () => {
    const run = ['2027-12-31', '2028-01-01', '2028-01-02']
    expect(streakOf(daily(run, '2027-12-31'), '2028-01-02', 'mon')).toMatchObject({ current: 3 })
    const leap = ['2028-02-28', '2028-02-29', '2028-03-01']
    expect(streakOf(daily(leap, '2028-02-28'), '2028-03-01', 'mon')).toMatchObject({ current: 3 })
  })
})

describe('streaks for a number of times a week', () => {
  it('counts whole weeks, with this one still open', () => {
    const habit = weekly(2, december(1, 3, 8, 10, 14))
    expect(streakOf(habit, TODAY, 'mon')).toEqual({ unit: 'week', current: 2, best: 2 })
    expect(
      streakOf({ ...habit, checkIns: [...habit.checkIns, TODAY] }, TODAY, 'mon'),
    ).toMatchObject({ current: 3, best: 3 })
  })

  it('ends at a week with fewer, once that week is over', () => {
    const habit = weekly(2, december(1, 3, 8, 14, 16))
    expect(streakOf(habit, TODAY, 'mon')).toMatchObject({ current: 1, best: 1 })
  })

  it('follows the day the person’s week starts on', () => {
    // Sunday 13 December ends one week or begins the next.
    const habit = weekly(2, december(13, 14))
    expect(streakOf(habit, TODAY, 'sun')).toMatchObject({ current: 1 })
    expect(streakOf(habit, TODAY, 'mon')).toMatchObject({ current: 0 })
  })
})
