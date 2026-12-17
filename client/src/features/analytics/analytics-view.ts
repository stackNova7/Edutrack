import { readDate } from '@/features/calendar/calendar-view'
import {
  addDays,
  dayNumber,
  durationLabel,
  formatDate,
  longDate,
  monthStart,
  rangeLabel,
  weekOf,
} from '@/lib/dates'
import type { Analytics, AnalyticsDay } from '@/lib/types'

// Which days Analytics adds up, kept in the page address so links, reloads and Back work.

export const VIEWS = { week: { label: 'Week' }, month: { label: 'Month' } } as const
export type View = keyof typeof VIEWS

export interface AnalyticsState {
  view: View
  /** A day in the week or month shown. */
  date: string
}

export function readAnalytics(search: URLSearchParams, today: string): AnalyticsState {
  const view = search.get('view') ?? ''
  return {
    view: Object.hasOwn(VIEWS, view) ? (view as View) : 'week',
    date: readDate(search, today),
  }
}

export function toAddress({ view, date }: AnalyticsState, today: string) {
  const search = new URLSearchParams()
  if (view !== 'week') search.set('view', view)
  if (date !== today) search.set('date', date)
  return search
}

/** The first and last day added up. */
export function periodOf({ view, date }: AnalyticsState, startsOn: 'mon' | 'sun') {
  if (view === 'month') return { from: monthStart(date), to: addDays(monthStart(date, 1), -1) }
  const week = weekOf(date, startsOn)
  return { from: week[0] ?? date, to: week[6] ?? date }
}

/** The day to open after moving one week or month on or back. */
export function stepFrom({ view, date }: AnalyticsState, direction: 1 | -1, today: string) {
  if (view === 'week') return addDays(date, 7 * direction)
  const first = monthStart(date, direction)
  return monthStart(today) === first ? today : first
}

export function periodTitle(state: AnalyticsState, startsOn: 'mon' | 'sun') {
  if (state.view === 'month') return formatDate(state.date, { month: 'long', year: 'numeric' })
  const { from, to } = periodOf(state, startsOn)
  return rangeLabel(from, to)
}

/** "This week", "Last month", or the dates. */
export function periodName(state: AnalyticsState, startsOn: 'mon' | 'sun', today: string) {
  const now = periodOf({ ...state, date: today }, startsOn)
  const shown = periodOf(state, startsOn)
  const previous = periodOf(
    { ...state, date: stepFrom({ ...state, date: today }, -1, today) },
    startsOn,
  )
  if (shown.from === now.from) return `this ${state.view}`
  if (shown.from === previous.from) return `last ${state.view}`
  return state.view === 'week'
    ? `the week of ${longDate(shown.from)}`
    : periodTitle(state, startsOn)
}

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`

/** One line under the heading that answers "how did it go?" */
export function periodSummary({ completed, time }: Analytics) {
  const finished =
    completed.total === 0 ? 'Nothing finished' : `${plural(completed.total, 'thing')} finished`
  if (time.trackedMinutes === 0) return `${finished}, no time tracked.`
  return `${finished}, ${durationLabel(time.trackedMinutes)} tracked.`
}

export interface Bucket {
  key: string
  /** Short, under the bar: "Mon", "1–6". */
  label: string
  /** In full, for screen readers: "Monday 14 December", "1 to 6 Dec 2026". */
  name: string
  isCurrent: boolean
  days: AnalyticsDay[]
}

/**
 * What one bar stands for: a day in a week, a week in a month. A month's first and last weeks
 * keep only its own days.
 */
export function bucketsOf(
  days: AnalyticsDay[],
  view: View,
  startsOn: 'mon' | 'sun',
  today: string,
): Bucket[] {
  if (view === 'week') {
    return days.map((day) => ({
      key: day.date,
      label: formatDate(day.date, { weekday: 'short' }),
      name: longDate(day.date),
      isCurrent: day.date === today,
      days: [day],
    }))
  }
  const weeks = new Map<string, AnalyticsDay[]>()
  for (const day of days) {
    const first = weekOf(day.date, startsOn)[0] ?? day.date
    weeks.set(first, [...(weeks.get(first) ?? []), day])
  }
  return [...weeks.entries()].map(([key, inWeek]) => {
    const first = inWeek[0]?.date ?? key
    const last = inWeek.at(-1)?.date ?? key
    return {
      key,
      label: first === last ? `${dayNumber(first)}` : `${dayNumber(first)}–${dayNumber(last)}`,
      name: first === last ? longDate(first) : rangeLabel(first, last),
      isCurrent: today >= first && today <= last,
      days: inWeek,
    }
  })
}

export const totalOf = (days: AnalyticsDay[], field: Exclude<keyof AnalyticsDay, 'date'>) =>
  days.reduce((total, day) => total + day[field], 0)

/** "3 of 4 times", "2 of 5 days". */
export const habitLabel = ({ done, expected }: { done: number; expected: number }) =>
  `${done} of ${plural(expected, 'time')}`

export { plural }
