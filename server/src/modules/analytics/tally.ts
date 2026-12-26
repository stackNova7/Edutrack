import type { Weekday } from '../../generated/prisma/client.js'
import { addDays, startOfDay, weekdayOf } from '../../lib/time-zones.js'

// The sums behind the Analytics page. Dates are YYYY-MM-DD throughout, so they compare as text.

/** Every date from `from` to `to`, both included. */
export function datesBetween(from: string, to: string): string[] {
  const dates = []
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date)
  return dates
}

export interface Span {
  startedAt: Date
  /** Null for the timer that is running: it counts up to `now`. */
  endedAt: Date | null
}

interface DayBounds {
  date: string
  start: number
  end: number
}

/** When each day starts and ends in the person's time zone. Slow enough to work out only once. */
export const boundsOf = (dates: string[], zone: string): DayBounds[] =>
  dates.map((date) => ({
    date,
    start: startOfDay(zone, date).getTime(),
    end: startOfDay(zone, date, 1).getTime(),
  }))

/**
 * The seconds of each span that fall on each day. Time that runs past
 * midnight counts on both days, and time outside the dates isn't counted.
 */
export function secondsByDay(spans: Span[], days: DayBounds[], now: Date) {
  const totals = new Map(days.map(({ date }) => [date, 0]))
  for (const span of spans) {
    const start = span.startedAt.getTime()
    const end = (span.endedAt ?? now).getTime()
    for (const day of days) {
      const overlap = Math.min(end, day.end) - Math.max(start, day.start)
      if (overlap > 0) totals.set(day.date, (totals.get(day.date) ?? 0) + overlap / 1000)
    }
  }
  return totals
}

export interface HabitInPeriod {
  days: Weekday[]
  timesPerWeek: number | null
  /** The first day it counts from. */
  startsOn: string
  checkIns: string[]
}

/**
 * How much of a habit was done from `from` to `to`, against how much was asked of it. A habit on
 * chosen days asks for those days; one with a number of times a week asks for that share of the
 * days. Days before it started ask for nothing. Null when it asks for nothing in the period.
 */
export function habitTally(habit: HabitInPeriod, from: string, to: string) {
  const first = habit.startsOn > from ? habit.startsOn : from
  if (first > to) return null
  const dates = datesBetween(first, to)
  const checkedIn = habit.checkIns.filter((date) => date >= first && date <= to)

  if (habit.timesPerWeek === null) {
    const isPlanned = (date: string) => habit.days.includes(weekdayOf(date))
    const expected = dates.filter(isPlanned).length
    if (expected === 0) return null
    return { done: checkedIn.filter(isPlanned).length, expected }
  }
  const expected = Math.ceil((habit.timesPerWeek * dates.length) / 7)
  return { done: Math.min(checkedIn.length, expected), expected }
}

/** A whole-number percentage, never above 100; null when there is nothing to measure. */
export const percentOf = (done: number, total: number) =>
  total > 0 ? Math.min(100, Math.floor((done / total) * 100)) : null
