import { describe, expect, it } from 'vitest'
import {
  daysBetween,
  dueInstant,
  isSupportedDate,
  localDate,
  localDue,
  moveDateOnlyDue,
  startOfDay,
  startOfWeek,
} from '../src/lib/time-zones.js'

const iso = (date: Date) => date.toISOString()

describe('dueInstant', () => {
  it('makes a date-only task due until the last moment of that local day', () => {
    const due = { date: '2026-12-16', time: null }
    expect(iso(dueInstant(due, 'Asia/Kolkata'))).toBe('2026-12-16T18:29:59.999Z')
    expect(iso(dueInstant(due, 'America/New_York'))).toBe('2026-12-17T04:59:59.999Z')
  })

  it('reads a time on the local clock, in summer and winter', () => {
    const at = (date: string) => iso(dueInstant({ date, time: '18:30' }, 'America/New_York'))
    expect(at('2026-07-01')).toBe('2026-07-01T22:30:00.000Z')
    expect(at('2026-12-01')).toBe('2026-12-01T23:30:00.000Z')
  })

  it('moves a time skipped by daylight saving forward', () => {
    const due = dueInstant({ date: '2026-03-08', time: '02:30' }, 'America/New_York')
    expect(localDue(due, true, 'America/New_York')).toEqual({ date: '2026-03-08', time: '03:30' })
  })
})

describe('localDue', () => {
  it.each(['UTC', 'Asia/Kolkata', 'America/New_York', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'])(
    'gives back the date and time that went in (%s)',
    (zone) => {
      for (const due of [
        { date: '2026-12-31', time: null },
        { date: '2026-12-31', time: '00:00' },
        { date: '2028-02-29', time: '23:59' },
      ]) {
        expect(localDue(dueInstant(due, zone), due.time !== null, zone)).toEqual(due)
      }
    },
  )
})

describe('startOfDay', () => {
  it('uses the local date, which can differ from the UTC date', () => {
    const lateEveningUtc = new Date('2026-12-15T20:00:00Z')
    expect(iso(startOfDay('Asia/Kolkata', lateEveningUtc))).toBe('2026-12-15T18:30:00.000Z')
    expect(iso(startOfDay('UTC', lateEveningUtc))).toBe('2026-12-15T00:00:00.000Z')
  })

  it('counts calendar days, so a daylight-saving day is 25 hours long', () => {
    const start = startOfDay('America/New_York', '2026-11-01')
    const next = startOfDay('America/New_York', '2026-11-01', 1)
    expect((next.getTime() - start.getTime()) / 3_600_000).toBe(25)
  })
})

describe('moveDateOnlyDue', () => {
  it('keeps the calendar date when the time zone changes', () => {
    const due = dueInstant({ date: '2026-12-16', time: null }, 'UTC')
    const moved = moveDateOnlyDue(due, 'UTC', 'Asia/Kolkata')
    expect(localDue(moved, false, 'Asia/Kolkata').date).toBe('2026-12-16')
  })
})

describe('isSupportedDate', () => {
  it.each([
    ['2028-02-29', true],
    ['2026-02-29', false],
    ['2026-02-30', false],
    ['2026-1-5', false],
    ['1999-12-31', false],
    ['2101-01-01', false],
    ['tomorrow', false],
  ])('%s → %s', (date, expected) => {
    expect(isSupportedDate(date)).toBe(expected)
  })
})

describe('startOfWeek', () => {
  const week = (from: string, startsOn: 'mon' | 'sun', zone = 'Asia/Kolkata') =>
    localDate(startOfWeek(zone, new Date(from), startsOn), zone)

  it('finds the Monday or Sunday that begins the week', () => {
    expect(week('2026-12-16T06:00:00Z', 'mon')).toBe('2026-12-14')
    expect(week('2026-12-16T06:00:00Z', 'sun')).toBe('2026-12-13')
  })

  it('keeps a Sunday in the right week for both settings', () => {
    expect(week('2026-12-20T06:00:00Z', 'mon')).toBe('2026-12-14')
    expect(week('2026-12-20T06:00:00Z', 'sun')).toBe('2026-12-20')
  })

  it('goes by the local day: late Sunday in UTC is already Monday in India', () => {
    expect(week('2026-12-20T20:00:00Z', 'mon')).toBe('2026-12-21')
    expect(week('2026-12-20T20:00:00Z', 'mon', 'UTC')).toBe('2026-12-14')
  })
})

describe('daysBetween', () => {
  it('counts calendar days across months and leap years', () => {
    expect(daysBetween('2026-12-16', '2026-12-16')).toBe(0)
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
  })
})
