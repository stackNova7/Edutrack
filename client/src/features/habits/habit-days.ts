import { addDays, monthStart, rangeLabel, weekdayOf } from '@/lib/dates'
import type { Habit } from '@/lib/types'

// What a habit's check-ins add up to. A day without one is never called missed: the counts say
// what was done, out of the days that counted.

/** Whether a habit is meant for that day. One with a number of times a week has no set days. */
export const isPlanned = (habit: Habit, date: string) => habit.days.includes(weekdayOf(date))

export const isDone = (habit: Habit, date: string) => habit.checkIns.includes(date)

/** The days among these that a habit on chosen days was meant for, since it was added. */
const plannedAmong = (habit: Habit, dates: string[]) =>
  dates.filter((date) => date >= habit.startsOn && isPlanned(habit, date))

const doneAmong = (habit: Habit, dates: string[]) => dates.filter((date) => isDone(habit, date))

/** How often it was done in a week, and how often it was meant to be. Nothing before it began. */
export function weekCount(habit: Habit, week: string[]) {
  if ((week.at(-1) ?? '') < habit.startsOn) return null
  if (habit.timesPerWeek !== null) {
    return { done: doneAmong(habit, week).length, wanted: habit.timesPerWeek }
  }
  const planned = plannedAmong(habit, week)
  if (planned.length === 0) return null
  return { done: doneAmong(habit, planned).length, wanted: planned.length }
}

/** "2 of 5 this week", or "4 times this week" for more than was asked. */
export function weekLabel(habit: Habit, week: string[], isThisWeek: boolean) {
  const count = weekCount(habit, week)
  if (!count) return undefined
  const amount =
    count.done > count.wanted ? `${count.done} times` : `${count.done} of ${count.wanted}`
  return `${amount} ${isThisWeek ? 'this' : 'that'} week`
}

/** The streak and the best one, leaving out whatever is still zero. */
export function streakLabels({ unit, current, best }: Habit['streak']) {
  const length = (count: number) => `${count} ${unit}${count === 1 ? '' : 's'}`
  if (current === 0) return best === 0 ? [] : [`Best streak: ${length(best)}`]
  if (current < best) return [`Streak: ${length(current)}`, `Best: ${length(best)}`]
  return [`Streak: ${length(current)}${best > 1 ? ', your best' : ''}`]
}

/**
 * How many habits were done on a day, out of those that counted. A habit with a number of times a
 * week only counts on the days it's done, so a rest day never weighs against anyone.
 */
export function dayTally(habits: Habit[], date: string) {
  const done = habits.filter((habit) => isDone(habit, date)).length
  const counted = habits.filter(
    (habit) => isDone(habit, date) || plannedAmong(habit, [date]).length > 0,
  ).length
  return { done, counted }
}

/** How strongly a day is filled in: not at all, some, half or more, everything. */
export function shadeOf({ done, counted }: ReturnType<typeof dayTally>) {
  if (done === 0) return 0
  if (done === counted) return 3
  return done * 2 >= counted ? 2 : 1
}

/** One line about today. Nothing to say while all that's open could be done on another day too. */
export function todaySummary(habits: Habit[], today: string) {
  const { done, counted } = dayTally(habits, today)
  if (counted === 0) {
    return habits.some((habit) => habit.timesPerWeek !== null)
      ? undefined
      : 'Nothing planned today.'
  }
  return done === counted ? 'All done for today.' : `${done} of ${counted} done today`
}

/** One line about a month, up to today. */
export function monthSummary(habits: Habit[], dates: string[], today: string) {
  const past = dates.filter((date) => date <= today)
  const soFar = past.length < dates.length ? ' so far' : ''
  const [only, ...others] = habits
  if (only && others.length === 0 && only.timesPerWeek === null) {
    const planned = plannedAmong(only, past)
    if (planned.length > 0) {
      const days = planned.length === 1 ? 'day' : 'days'
      return `Done on ${doneAmong(only, planned).length} of ${planned.length} ${days}${soFar}`
    }
  }
  const checkIns = habits.reduce((sum, habit) => sum + doneAmong(habit, past).length, 0)
  if (checkIns === 0) return soFar ? 'No check-ins yet' : 'No check-ins'
  return `${checkIns} ${checkIns === 1 ? 'check-in' : 'check-ins'}${soFar}`
}

/** What there is to do today: planned for it, or still short of its number of times this week. */
export const habitsForToday = (habits: Habit[], week: string[], today: string) =>
  habits.filter((habit) => {
    if (isDone(habit, today) || isPlanned(habit, today)) return true
    const count = habit.timesPerWeek !== null && weekCount(habit, week)
    return count && count.done < count.wanted
  })

export function weekTitle(week: string[], today: string) {
  if (week.includes(today)) return 'This week'
  if (week.includes(addDays(today, -7))) return 'Last week'
  return rangeLabel(week[0] ?? today, week[6] ?? today)
}

// There is nothing to check in after today, so moving on stops there.
const noLaterThan = (date: string, today: string) => (date > today ? today : date)

export const stepWeek = (date: string, direction: 1 | -1, today: string) =>
  noLaterThan(addDays(date, 7 * direction), today)

/** The last day of the month before or after. */
export const stepMonth = (date: string, direction: 1 | -1, today: string) =>
  noLaterThan(addDays(monthStart(date, direction + 1), -1), today)
