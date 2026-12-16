import { DateTime } from 'luxon'

// All calendar maths happens here, in the person's own IANA time zone, so "today",
// "overdue" and due dates mean the same thing everywhere in the API.

/** A calendar date and, if set, a wall-clock time, as the person reads them. */
export interface LocalDue {
  /** YYYY-MM-DD */
  date: string
  /** HH:mm on a 24-hour clock, or null for "any time that day". */
  time: string | null
}

function dayIn(date: string, zone: string): DateTime {
  const day = DateTime.fromISO(date, { zone })
  if (!day.isValid) throw new RangeError(`${date} is not a valid date in ${zone}`)
  return day
}

/** True for a real calendar date written YYYY-MM-DD, from 2000 to 2100. */
export function isSupportedDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const day = DateTime.fromISO(value, { zone: 'utc' })
  return day.isValid && day.year >= 2000 && day.year <= 2100
}

/**
 * The moment a due date means in `zone`: that time on that day, or the day's last
 * millisecond when there is no time, so a date-only task is due all day and becomes
 * overdue at midnight. A time skipped by a daylight-saving change moves forward.
 */
export function dueInstant(due: LocalDue, zone: string): Date {
  const day = dayIn(due.date, zone)
  if (due.time === null) return day.endOf('day').toJSDate()
  const [hour = 0, minute = 0] = due.time.split(':').map(Number)
  return day.set({ hour, minute }).toJSDate()
}

/** How a stored due moment reads in `zone`. */
export function localDue(dueAt: Date, hasTime: boolean, zone: string): LocalDue {
  const local = DateTime.fromJSDate(dueAt, { zone })
  return { date: local.toFormat('yyyy-MM-dd'), time: hasTime ? local.toFormat('HH:mm') : null }
}

/**
 * Midnight in `zone` at the start of a day: the day containing `from` (an instant, or a
 * YYYY-MM-DD date), moved by `addDays`. Days are calendar days, so 23- and 25-hour
 * daylight-saving days come out right.
 */
export function startOfDay(zone: string, from: Date | string, addDays = 0): Date {
  const base = typeof from === 'string' ? dayIn(from, zone) : DateTime.fromJSDate(from, { zone })
  return base.startOf('day').plus({ days: addDays }).toJSDate()
}

/** A date-only due moment after a time zone change: the same calendar date in the new zone. */
export function moveDateOnlyDue(dueAt: Date, from: string, to: string): Date {
  return dueInstant({ date: localDue(dueAt, false, from).date, time: null }, to)
}

/** The calendar date (YYYY-MM-DD) a moment falls on in `zone`. */
export function localDate(moment: Date, zone: string): string {
  return DateTime.fromJSDate(moment, { zone }).toFormat('yyyy-MM-dd')
}

/** Midnight in `zone` at the start of the week containing `from`. */
export function startOfWeek(zone: string, from: Date, weekStartsOn: 'mon' | 'sun'): Date {
  const { weekday } = DateTime.fromJSDate(from, { zone }) // 1 is Monday, 7 is Sunday
  return startOfDay(zone, from, -(weekStartsOn === 'mon' ? weekday - 1 : weekday % 7))
}

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const

/** The day of the week a YYYY-MM-DD date falls on. */
export const weekdayOf = (date: string) =>
  WEEKDAYS[dayIn(date, 'utc').weekday - 1] as (typeof WEEKDAYS)[number]

/** The date `days` after a YYYY-MM-DD date. */
export const addDays = (date: string, days: number): string =>
  dayIn(date, 'utc').plus({ days }).toFormat('yyyy-MM-dd')

/** How many days `to` is after `from`; both are YYYY-MM-DD dates. */
export function daysBetween(from: string, to: string): number {
  return dayIn(to, 'utc').diff(dayIn(from, 'utc'), 'days').days
}

/** DATE columns come back as midnight UTC on that day. */
export const toDate = (date: string) => new Date(`${date}T00:00:00Z`)
export const fromDate = (date: Date) => date.toISOString().slice(0, 10)
