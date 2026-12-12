import {
  addDays,
  dayLabel,
  daysBetween,
  formatDate,
  isDate,
  longDate,
  monthStart,
  rangeLabel,
  weekOf,
  weeksOfMonth,
} from '@/lib/dates'
import { splitList } from '@/lib/list-filters'
import type { CalendarEntry } from '@/lib/types'

// What the calendar shows, kept in the page address so links, reloads and the back button work.

export const VIEWS = {
  month: { label: 'Month' },
  week: { label: 'Week' },
  day: { label: 'Day' },
} as const
export type View = keyof typeof VIEWS

/** The kinds of entry people tell apart. Exams get their own: they can't be moved. */
export const KIND_LABELS = { task: 'Tasks', coursework: 'Coursework', exam: 'Exams' } as const
export type Kind = keyof typeof KIND_LABELS
export const KINDS = Object.keys(KIND_LABELS) as Kind[]

export const kindOf = (entry: CalendarEntry): Kind => {
  if (entry.kind === 'task') return 'task'
  return entry.type === 'exam' ? 'exam' : 'coursework'
}

const IMPORTANCE: Record<Kind, number> = { exam: 0, coursework: 1, task: 2 }

/** Where only a few fit: what's still open first, then exams, coursework and tasks. */
export const byImportance = (entries: CalendarEntry[]) =>
  [...entries].sort(
    (a, b) => Number(a.isDone) - Number(b.isDone) || IMPORTANCE[kindOf(a)] - IMPORTANCE[kindOf(b)],
  )

export interface CalendarState {
  view: View
  /** The day that is open, or the one that says which week or month is. */
  date: string
  hidden: Kind[]
}

// The API takes dates from 2000 to 2100, and a month reaches a few days into its neighbours.
const isInRange = (date: string) => date >= '2001-01-01' && date <= '2099-12-31'

/** Reads an address, ignoring anything it doesn't know. Without a date it's about today. */
export function readCalendar(search: URLSearchParams, today: string): CalendarState {
  const view = search.get('view') ?? ''
  const date = search.get('date') ?? ''
  const hidden = splitList(search.get('hide'))
  return {
    view: Object.hasOwn(VIEWS, view) ? (view as View) : 'month',
    date: isDate(date) && isInRange(date) ? date : today,
    hidden: KINDS.filter((kind) => hidden.includes(kind)),
  }
}

export function toAddress({ view, date, hidden }: CalendarState, today: string) {
  const search = new URLSearchParams()
  if (view !== 'month') search.set('view', view)
  if (date !== today) search.set('date', date)
  if (hidden.length) search.set('hide', hidden.join(','))
  return search
}

/** The date to open when moving one month, week or day on or back. */
export function stepFrom({ view, date }: CalendarState, direction: 1 | -1, today: string) {
  if (view === 'day') return addDays(date, direction)
  if (view === 'week') return addDays(date, 7 * direction)
  const first = monthStart(date, direction)
  return monthStart(today) === first ? today : first
}

/** The weeks to load. A day loads its week, so the days beside it open at once. */
export const weeksShown = ({ view, date }: CalendarState, startsOn: 'mon' | 'sun') =>
  view === 'month' ? weeksOfMonth(date, startsOn) : [weekOf(date, startsOn)]

/** Whether a loaded day belongs to what the heading names. */
export function isInPeriod({ view, date }: CalendarState, day: string) {
  if (view === 'day') return day === date
  return view === 'week' || monthStart(day) === monthStart(date)
}

export function periodTitle({ view, date }: CalendarState, startsOn: 'mon' | 'sun', today: string) {
  if (view === 'month') return formatDate(date, { month: 'long', year: 'numeric' })
  if (view === 'day') {
    const isThisYear = date.slice(0, 4) === today.slice(0, 4)
    return isThisYear ? longDate(date) : `${longDate(date)} ${date.slice(0, 4)}`
  }
  const week = weekOf(date, startsOn)
  return rangeLabel(week[0] ?? date, week[6] ?? date)
}

/** One line under the heading that answers "how much is there?" */
export function periodSummary(entries: CalendarEntry[], hiddenCount: number) {
  if (entries.length === 0) {
    if (hiddenCount > 0) return `Nothing to show. ${hiddenCount} hidden by the boxes you unticked.`
    return 'Nothing due.'
  }
  const done = entries.filter((entry) => entry.isDone).length
  const open = entries.length - done
  if (open === 0) return done === 1 ? 'The one thing due is done.' : `All ${done} done.`
  return done === 0 ? `${open} to do` : `${open} to do, ${done} done`
}

/** "Tomorrow", "In 5 days", "3 days ago". */
export function distanceLabel(date: string, today: string) {
  const days = daysBetween(today, date)
  if (Math.abs(days) <= 1) return dayLabel(date, today)
  return days > 0 ? `In ${days} days` : `${-days} days ago`
}

/** What a screen reader hears for a day in the grid, where sighted people see the marks. */
export function describeDay(date: string, today: string, entries: CalendarEntry[]) {
  const exams = entries.filter((entry) => kindOf(entry) === 'exam').length
  return [
    longDate(date),
    date === today && 'today',
    entries.length > 0 && `${entries.length} due`,
    exams > 0 && `${exams} ${exams === 1 ? 'exam' : 'exams'}`,
  ]
    .filter(Boolean)
    .join(', ')
}
