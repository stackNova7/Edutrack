import type { BlockDayState, Weekday } from '../../generated/prisma/client.js'
import { addDays, weekdayOf } from '../../lib/time-zones.js'

// A repeating block is stored once; these work out the days it happens on. Dates are
// YYYY-MM-DD throughout, so they compare as text.

export interface Pattern {
  startsOn: string
  endsOn: string | null
  repeatsOn: Weekday[]
}

/** DATE columns come back as midnight UTC on that day. */
export const toDate = (date: string) => new Date(`${date}T00:00:00Z`)
export const fromDate = (date: Date) => date.toISOString().slice(0, 10)

export const patternOf = (row: {
  startsOn: Date
  endsOn: Date | null
  repeatsOn: Weekday[]
}): Pattern => ({
  startsOn: fromDate(row.startsOn),
  endsOn: row.endsOn && fromDate(row.endsOn),
  repeatsOn: row.repeatsOn,
})

export const isRepeating = (pattern: Pick<Pattern, 'repeatsOn'>) => pattern.repeatsOn.length > 0

/** Whether the pattern includes a day, leaving aside days that were taken out. */
export function fitsPattern({ startsOn, endsOn, repeatsOn }: Pattern, date: string): boolean {
  if (date < startsOn || (endsOn !== null && date > endsOn)) return false
  return repeatsOn.length === 0 || repeatsOn.includes(weekdayOf(date))
}

/** The first day on or after `from` that the pattern includes, or null if there is none. */
export function firstDay(pattern: Pattern, from: string): string | null {
  const start = from > pattern.startsOn ? from : pattern.startsOn
  // Every weekly pattern has a day within a week.
  for (let day = 0; day < 7; day += 1) {
    const date = addDays(start, day)
    if (fitsPattern(pattern, date)) return date
  }
  return null
}

/** The days from `from` to `to` a block happens on, and whether each was completed. */
export function occurrences(
  pattern: Pattern,
  days: { date: Date; state: BlockDayState }[],
  from: string,
  to: string,
): { date: string; isCompleted: boolean }[] {
  const states = new Map(days.map(({ date, state }) => [fromDate(date), state]))
  const start = from > pattern.startsOn ? from : pattern.startsOn
  const end = pattern.endsOn !== null && pattern.endsOn < to ? pattern.endsOn : to
  const found = []
  for (let date = start; date <= end; date = addDays(date, 1)) {
    if (!fitsPattern(pattern, date) || states.get(date) === 'removed') continue
    found.push({ date, isCompleted: states.get(date) === 'completed' })
  }
  return found
}
