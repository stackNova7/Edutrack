import { readDate } from '@/features/calendar/calendar-view'
import { addDays, dayLabel, longDate, rangeLabel, weekOf } from '@/lib/dates'
import type { Analytics, WeeklyReview } from '@/lib/types'

// Which week is being reviewed, kept in the page address. With none named, it's the week that
// just ended: that is the one worth looking back on.

/** The first day of the week `date` is in. */
export const weekStart = (date: string, startsOn: 'mon' | 'sun') =>
  weekOf(date, startsOn)[0] ?? date

/** The week the page shows. A week that hasn't started yet goes back to this one. */
export function readWeek(search: URLSearchParams, today: string, startsOn: 'mon' | 'sun') {
  const thisWeek = weekStart(today, startsOn)
  if (!search.has('date')) return addDays(thisWeek, -7)
  const week = weekStart(readDate(search, today), startsOn)
  return week > thisWeek ? thisWeek : week
}

export const toAddress = (week: string, today: string, startsOn: 'mon' | 'sun') => {
  const search = new URLSearchParams()
  if (week !== addDays(weekStart(today, startsOn), -7)) search.set('date', week)
  return search
}

export const weekTitle = (week: string) => rangeLabel(week, addDays(week, 6))

/** "This week", "Last week", or "The week of Monday 30 November". */
export function weekName(week: string, today: string, startsOn: 'mon' | 'sun') {
  const thisWeek = weekStart(today, startsOn)
  if (week === thisWeek) return 'This week'
  if (week === addDays(thisWeek, -7)) return 'Last week'
  return `The week of ${longDate(week)}`
}

/** The days slipped work can move to: today and the six after it. */
export const moveChoices = (today: string) =>
  Array.from({ length: 7 }, (_, day) => {
    const date = addDays(today, day)
    return { date, label: dayLabel(date, today) }
  })

/** The focus set the week before this one, if the person wrote one. */
export const focusFor = (week: string, reviews: WeeklyReview[]) =>
  reviews.find((review) => review.weekOf === addDays(week, -7))?.nextFocus || null

/** The few numbers a look back needs, as sentences. */
export function lookBack({ completed, due, time, habits }: Analytics) {
  const kept = habits.reduce((total, habit) => total + habit.done, 0)
  const asked = habits.reduce((total, habit) => total + habit.expected, 0)
  return {
    finished: completed.total,
    due: due.total === 0 ? null : { done: due.completed, total: due.total, percent: due.percent },
    time,
    habits: asked === 0 ? null : { kept, asked },
  }
}

/** The first line of a note, for the list of earlier reviews. */
export function snippet(review: WeeklyReview) {
  const text = review.nextFocus || review.wentWell || review.toChange
  const line = text.split('\n')[0] ?? ''
  return line.length > 90 ? `${line.slice(0, 89).trimEnd()}…` : line
}
