import type { Weekday } from '../../generated/prisma/client.js'
import { WEEKDAYS } from '../../lib/time-zones.js'

// How many times in a row a habit was kept, worked out from its check-ins. A habit on chosen days
// counts those days; one with a number of times a week counts whole weeks. Today, and this week,
// are still open: they add to a streak once they're done and never end one before that.

export interface Frequency {
  /** Empty when it is a number of times a week. */
  days: Weekday[]
  timesPerWeek: number | null
}

export interface Streak {
  unit: 'day' | 'week'
  current: number
  best: number
}

interface History extends Frequency {
  /** YYYY-MM-DD, as are the rest. */
  startsOn: string
  checkIns: string[]
}

/** Days counted from 1 January 1970, a Thursday. Years of them are walked through quickly. */
const toDay = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000
const weekdayIndex = (day: number) => (day + 3) % 7

/** Counts a run from `first` to `last`. The last one is still open, so it can't end the run. */
function countRun(first: number, last: number, isKept: (step: number) => boolean | null) {
  let current = 0
  let best = 0
  for (let step = first; step <= last; step += 1) {
    const kept = isKept(step)
    if (kept) current += 1
    else if (kept === false && step !== last) current = 0
    best = Math.max(best, current)
  }
  return { current, best }
}

export function streakOf(habit: History, today: string, weekStartsOn: 'mon' | 'sun'): Streak {
  const checkedIn = new Set(habit.checkIns.map(toDay))
  const first = Math.min(toDay(habit.startsOn), ...checkedIn)
  const last = toDay(today)

  if (habit.timesPerWeek === null) {
    const days = new Set(habit.days.map((day) => WEEKDAYS.indexOf(day)))
    // Other days are skipped: they neither add to a streak nor end it.
    const isKept = (day: number) => (days.has(weekdayIndex(day)) ? checkedIn.has(day) : null)
    return { unit: 'day', ...countRun(first, last, isKept) }
  }

  const weekOf = (day: number) => Math.floor((day + (weekStartsOn === 'mon' ? 3 : 4)) / 7)
  const times = new Map<number, number>()
  for (const day of checkedIn) times.set(weekOf(day), (times.get(weekOf(day)) ?? 0) + 1)
  const wanted = habit.timesPerWeek
  return {
    unit: 'week',
    ...countRun(weekOf(first), weekOf(last), (week) => (times.get(week) ?? 0) >= wanted),
  }
}
