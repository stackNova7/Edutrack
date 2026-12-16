import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  byImportance,
  type CalendarState,
  describeDay,
  distanceLabel,
  isInPeriod,
  kindOf,
  periodSummary,
  periodTitle,
  readCalendar,
  stepFrom,
  toAddress,
  weeksShown,
} from '@/features/calendar/calendar-view'
import type { AcademicType, CalendarEntry } from '@/lib/types'

// Labels follow the reader's English, so pin one.
beforeEach(() => vi.stubGlobal('navigator', { language: 'en-GB' }))
afterEach(() => vi.unstubAllGlobals())

const today = '2026-12-13'
const read = (address: string) => readCalendar(new URLSearchParams(address), today)
const month = (date: string): CalendarState => ({ view: 'month', date, hidden: [] })
const week = (date: string): CalendarState => ({ view: 'week', date, hidden: [] })
const day = (date: string): CalendarState => ({ view: 'day', date, hidden: [] })

const shared = (title: string, isDone: boolean) => ({
  id: title,
  title,
  due: { date: '2026-12-17', time: null, at: '2026-12-17T18:29:59.999Z' },
  isDone,
  isOverdue: false,
})
const task = (title: string, isDone = false): CalendarEntry => ({
  ...shared(title, isDone),
  kind: 'task',
  status: isDone ? 'completed' : 'todo',
  priority: 'medium',
  category: null,
})
const item = (title: string, type: AcademicType, isDone = false): CalendarEntry => ({
  ...shared(title, isDone),
  kind: 'academic',
  status: isDone ? 'completed' : 'todo',
  type,
  subject: null,
})

describe('the address', () => {
  it('opens on this month when it says nothing', () => {
    expect(read('')).toEqual(month(today))
    expect(toAddress(month(today), today).toString()).toBe('')
  })

  it('gives back what was put in', () => {
    const state: CalendarState = { view: 'week', date: '2027-01-04', hidden: ['task', 'exam'] }
    expect(readCalendar(toAddress(state, today), today)).toEqual(state)
  })

  it('ignores what it doesn’t know', () => {
    expect(read('view=year&date=2026-02-31&hide=exam,nonsense')).toEqual({
      view: 'month',
      date: today,
      hidden: ['exam'],
    })
    expect(read('view=toString')).toEqual(month(today))
  })

  it('stays within the dates the server takes', () => {
    expect(read('date=1999-12-31').date).toBe(today)
    expect(read('date=2101-01-01').date).toBe(today)
    expect(read('date=2099-12-31').date).toBe('2099-12-31')
  })
})

describe('stepFrom', () => {
  it('moves by what is on screen', () => {
    expect(stepFrom(day('2026-12-31'), 1, today)).toBe('2027-01-01')
    expect(stepFrom(week('2026-12-31'), -1, today)).toBe('2026-12-24')
    expect(stepFrom(month('2027-01-31'), 1, today)).toBe('2027-02-01')
  })

  it('opens today when coming back to this month', () => {
    expect(stepFrom(month('2027-01-01'), -1, today)).toBe(today)
    expect(stepFrom(month('2026-11-01'), 1, today)).toBe(today)
  })
})

describe('what is on screen', () => {
  it('loads whole weeks', () => {
    expect(weeksShown(month(today), 'mon')).toHaveLength(5)
    expect(weeksShown(week(today), 'sun')[0]?.[0]).toBe('2026-12-13')
    expect(weeksShown(day(today), 'mon')[0]?.[0]).toBe('2026-12-07')
  })

  it('counts only the days the heading names', () => {
    expect(isInPeriod(month(today), '2026-11-30')).toBe(false)
    expect(isInPeriod(month(today), '2026-12-31')).toBe(true)
    expect(isInPeriod(week('2026-12-31'), '2027-01-03')).toBe(true)
    expect(isInPeriod(day(today), '2026-12-12')).toBe(false)
  })

  it('names the period, with the year of a day only when it isn’t this one', () => {
    expect(periodTitle(month(today), 'mon', today)).toBe('December 2026')
    expect(periodTitle(week(today), 'mon', today)).toBe('7 to 13 Dec 2026')
    expect(periodTitle(week(today), 'sun', today)).toBe('13 to 19 Dec 2026')
    expect(periodTitle(day(today), 'mon', today)).not.toContain('2026')
    expect(periodTitle(day('2027-01-04'), 'mon', today)).toContain('2027')
  })
})

describe('entries', () => {
  it('tells exams from other coursework', () => {
    expect(kindOf(task('Buy paper'))).toBe('task')
    expect(kindOf(item('Lab record', 'lab_record'))).toBe('coursework')
    expect(kindOf(item('Finals', 'exam'))).toBe('exam')
  })

  it('keeps open work and exams in sight when a day is full', () => {
    const entries = [
      item('Old exam', 'exam', true),
      task('Buy paper'),
      task('Email mentor'),
      item('Essay', 'assignment'),
      item('Finals', 'exam'),
    ]
    expect(byImportance(entries).map((entry) => entry.title)).toEqual([
      'Finals',
      'Essay',
      'Buy paper',
      'Email mentor',
      'Old exam',
    ])
    expect(entries[0]?.title).toBe('Old exam')
  })
})

describe('summaries', () => {
  it('says how much is left', () => {
    expect(periodSummary([], 0)).toBe('Nothing due.')
    expect(periodSummary([task('a')], 0)).toBe('1 to do')
    expect(periodSummary([task('a'), task('b', true)], 0)).toBe('1 to do, 1 done')
    expect(periodSummary([task('a', true)], 0)).toBe('The one thing due is done.')
    expect(periodSummary([task('a', true), task('b', true)], 0)).toBe('All 2 done.')
  })

  it('doesn’t call a month empty when its entries are only hidden', () => {
    expect(periodSummary([], 3)).toContain('3 hidden')
  })

  it('describes a day to a screen reader', () => {
    expect(describeDay(today, today, [], [])).toContain('today')
    expect(describeDay('2026-12-17', today, [task('a'), item('b', 'exam')], [])).toMatch(
      /2 due, 1 exam$/,
    )
  })

  it('says how far off a day is', () => {
    expect(distanceLabel(today, today)).toBe('Today')
    expect(distanceLabel('2026-12-12', today)).toBe('Yesterday')
    expect(distanceLabel('2026-12-18', today)).toBe('In 5 days')
    expect(distanceLabel('2026-12-01', today)).toBe('12 days ago')
  })
})
