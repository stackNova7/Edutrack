import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addDays,
  countdown,
  dayLabel,
  daysBetween,
  dueLabel,
  greeting,
  isDate,
  momentLabel,
  monthStart,
  rangeLabel,
  timeZones,
  todayIn,
  weekdayName,
  weekdayOf,
  weekFrom,
  weekOf,
  weeksOfMonth,
} from '@/lib/dates'

// Labels follow the reader's English, so pin one.
beforeEach(() => vi.stubGlobal('navigator', { language: 'en-GB' }))
afterEach(() => vi.unstubAllGlobals())

describe('todayIn', () => {
  it('gives the date in the person’s zone, not the computer’s', () => {
    const now = new Date('2026-12-12T20:00:00Z')
    expect(todayIn('UTC', now)).toBe('2026-12-12')
    expect(todayIn('Asia/Kolkata', now)).toBe('2026-12-13')
    expect(todayIn('America/Los_Angeles', now)).toBe('2026-12-12')
  })
})

describe('date sums', () => {
  it('crosses months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
  })

  it('counts whole days, also across a clock change', () => {
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2)
    expect(daysBetween('2026-12-12', '2026-12-11')).toBe(-1)
  })
})

describe('weeks', () => {
  it('starts on the day the person chose', () => {
    expect(weekFrom('mon').at(0)).toBe('mon')
    expect(weekFrom('sun')).toEqual(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'])
  })

  it('finds the week around a date', () => {
    // 13 December 2026 is a Sunday: the end of one week or the start of another.
    expect(weekdayOf('2026-12-13')).toBe('sun')
    expect(weekOf('2026-12-13', 'mon')).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ])
    expect(weekOf('2026-12-13', 'sun').at(0)).toBe('2026-12-13')
  })

  it('names each weekday correctly', () => {
    expect(weekFrom('mon').map((day) => weekdayName(day))).toEqual([
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ])
  })
})

describe('labels', () => {
  const today = '2026-12-12'

  it('uses words for the days around today', () => {
    expect(dayLabel('2026-12-12', today)).toBe('Today')
    expect(dayLabel('2026-12-13', today)).toBe('Tomorrow')
    expect(dayLabel('2026-12-11', today)).toBe('Yesterday')
  })

  it('adds the year only when it is another one', () => {
    expect(dayLabel('2026-12-20', today)).not.toContain('2026')
    expect(dayLabel('2027-01-04', today)).toContain('2027')
  })

  it('adds the time when there is one', () => {
    expect(dueLabel({ date: '2026-12-13', time: '18:30' }, today)).toBe('Tomorrow, 18:30')
    expect(dueLabel({ date: '2026-12-13', time: null }, today)).toBe('Tomorrow')
  })
})

describe('greeting', () => {
  it('follows the clock in the person’s zone', () => {
    const now = new Date('2026-12-12T06:00:00Z')
    expect(greeting('UTC', now)).toBe('Good morning')
    expect(greeting('Asia/Tokyo', now)).toBe('Good afternoon')
    expect(greeting('America/New_York', now)).toBe('Good evening')
  })
})

describe('timeZones', () => {
  it('uses current names and keeps the selected zone', () => {
    const zones = timeZones('Custom/Zone')
    expect(zones).toContain('Asia/Kolkata')
    expect(zones).not.toContain('Asia/Calcutta')
    expect(zones).toContain('UTC')
    expect(zones).toContain('Custom/Zone')
    expect(new Set(zones).size).toBe(zones.length)
  })
})

describe('countdown', () => {
  it('counts the days once a name such as Tomorrow no longer fits', () => {
    expect(countdown('2026-12-15', '2026-12-13')).toBe('in 2 days')
    expect(countdown('2027-01-13', '2026-12-13')).toBe('in 31 days')
  })

  it('stays quiet about today, tomorrow, the past and the far future', () => {
    for (const date of ['2026-12-13', '2026-12-14', '2026-12-01', '2027-01-14']) {
      expect(countdown(date, '2026-12-13'), date).toBeUndefined()
    }
  })
})

describe('momentLabel', () => {
  it('uses the day and time in the person’s zone', () => {
    const moment = '2026-12-12T20:40:00Z'
    expect(momentLabel(moment, 'Asia/Kolkata', '2026-12-13')).toMatch(/^Today, 0?2:10$/)
    expect(momentLabel(moment, 'UTC', '2026-12-13')).toBe('Yesterday, 20:40')
  })
})

describe('months', () => {
  it('steps from any day to the first of a month', () => {
    expect(monthStart('2026-12-31')).toBe('2026-12-01')
    expect(monthStart('2026-12-31', 1)).toBe('2027-01-01')
    expect(monthStart('2027-01-31', -1)).toBe('2026-12-01')
    // A month on from the 31st must not skip February.
    expect(monthStart('2027-01-31', 1)).toBe('2027-02-01')
  })

  it('covers every day of the month in whole weeks', () => {
    const weeks = weeksOfMonth('2026-12-17', 'mon')
    expect(weeks).toHaveLength(5)
    expect(weeks[0]?.[0]).toBe('2026-11-30')
    expect(weeks.at(-1)?.[6]).toBe('2027-01-03')
  })

  it('needs four to six weeks, depending on the month and the first day of the week', () => {
    // February 2027 starts on a Monday and has 28 days.
    expect(weeksOfMonth('2027-02-10', 'mon')).toHaveLength(4)
    expect(weeksOfMonth('2027-02-10', 'sun')).toHaveLength(5)
    // 1 August 2027 is a Sunday.
    expect(weeksOfMonth('2027-08-10', 'mon')).toHaveLength(6)
  })
})

describe('isDate', () => {
  it('accepts real dates only', () => {
    expect(isDate('2028-02-29')).toBe(true)
    for (const text of [
      '2027-02-29',
      '2026-13-01',
      '2026-1-1',
      '',
      'tomorrow',
      '2026-12-31T10:00',
    ]) {
      expect(isDate(text), text).toBe(false)
    }
  })
})

describe('rangeLabel', () => {
  it('leaves out what both ends share', () => {
    expect(rangeLabel('2026-12-07', '2026-12-13')).toBe('7 to 13 Dec 2026')
    expect(rangeLabel('2026-11-30', '2026-12-06')).toBe('30 Nov to 6 Dec 2026')
    expect(rangeLabel('2026-12-28', '2027-01-03')).toBe('28 Dec 2026 to 3 Jan 2027')
  })

  it('reads the same way round in American English', () => {
    vi.stubGlobal('navigator', { language: 'en-US' })
    expect(rangeLabel('2026-12-07', '2026-12-13')).toBe('Dec 7 to 13, 2026')
  })
})
