import type { Due, Weekday } from './types'

// The API sends days as "2026-12-31" in the person's own time zone. These helpers do their
// sums in UTC, so the computer's own zone never shifts a day.

export const WEEKDAYS: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

/** The interface is in English, so dates are too, in the reader's own flavour of it. */
const locale = () => {
  const language = globalThis.navigator?.language ?? ''
  return language.startsWith('en') ? language : 'en-GB'
}

const atNoon = (date: string) => new Date(`${date}T12:00:00Z`)
const toDate = (moment: Date) => moment.toISOString().slice(0, 10)

/** Today's date in a time zone, such as "2026-12-31". */
export function todayIn(timeZone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

/** The time in a time zone right now, such as "18:30". */
export const timeIn = (timeZone: string, now = new Date()) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now)

export function addDays(date: string, days: number) {
  const moment = atNoon(date)
  moment.setUTCDate(moment.getUTCDate() + days)
  return toDate(moment)
}

/** Whole days from one date to another: 1 for tomorrow, -1 for yesterday. */
export const daysBetween = (from: string, to: string) =>
  Math.round((atNoon(to).getTime() - atNoon(from).getTime()) / 86_400_000)

export const weekdayOf = (date: string): Weekday =>
  WEEKDAYS[(atNoon(date).getUTCDay() + 6) % 7] ?? 'mon'

/** The seven weekdays in the order the person's week runs. */
export const weekFrom = (startsOn: 'mon' | 'sun'): Weekday[] =>
  startsOn === 'mon' ? [...WEEKDAYS] : ['sun', ...WEEKDAYS.slice(0, 6)]

/** The seven dates of the week that contains `date`. */
export function weekOf(date: string, startsOn: 'mon' | 'sun') {
  const offset = weekFrom(startsOn).indexOf(weekdayOf(date))
  return Array.from({ length: 7 }, (_, day) => addDays(date, day - offset))
}

/** The first of the month that is `months` away from the one `date` is in. */
export function monthStart(date: string, months = 0) {
  const moment = atNoon(`${date.slice(0, 7)}-01`)
  moment.setUTCMonth(moment.getUTCMonth() + months)
  return toDate(moment)
}

/** The whole weeks a month touches, so the first and last can hold days of its neighbours. */
export function weeksOfMonth(date: string, startsOn: 'mon' | 'sun') {
  const nextMonth = monthStart(date, 1)
  const weeks = [weekOf(monthStart(date), startsOn)]
  for (;;) {
    const next = addDays(weeks.at(-1)?.[0] ?? date, 7)
    if (next >= nextMonth) return weeks
    weeks.push(weekOf(next, startsOn))
  }
}

/** Whether some text is a real date such as "2026-12-31". */
export const isDate = (text: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) &&
  !Number.isNaN(atNoon(text).getTime()) &&
  toDate(atNoon(text)) === text

export const formatDate = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale(), { ...options, timeZone: 'UTC' }).format(atNoon(date))

export const longDate = (date: string) =>
  formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })

/** "7 to 13 Dec 2026", leaving out whatever both ends share. */
export const rangeLabel = (from: string, to: string) =>
  new Intl.DateTimeFormat(locale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .formatRange(atNoon(from), atNoon(to))
    .replace(/\s*\p{Dash}\s*/u, ' to ')

export const dayNumber = (date: string) => Number(date.slice(8))

// 4 January 2027 is a Monday; any week would do for naming the days.
export const weekdayName = (day: Weekday, style: 'long' | 'short' = 'long') =>
  formatDate(addDays('2027-01-04', WEEKDAYS.indexOf(day)), { weekday: style })

/** "Today", "Tomorrow", "Yesterday", or "Sat 12 Dec" (with the year if it's another one). */
export function dayLabel(date: string, today: string) {
  const distance = daysBetween(today, date)
  if (distance === 0) return 'Today'
  if (distance === 1) return 'Tomorrow'
  if (distance === -1) return 'Yesterday'
  return formatDate(date, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(date.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }),
  })
}

/** "in 5 days", for dates from two days to a month away. "Tomorrow" needs no counting. */
export function countdown(date: string, today: string) {
  const days = daysBetween(today, date)
  return days >= 2 && days <= 31 ? `in ${days} days` : undefined
}

/** "18:30" the way the reader writes times. */
export const formatTime = (time: string) =>
  new Intl.DateTimeFormat(locale(), {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  })
    .format(new Date(`2027-01-04T${time}:00Z`))
    // "6:00 PM" stays on one line.
    .replace(/\s/g, '\u00a0')

const DAY_MINUTES = 24 * 60

/** Minutes after midnight. As an end, "00:00" is the midnight that ends the day. */
export function toMinutes(time: string, isEnd = false) {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  return hour * 60 + minute || (isEnd ? DAY_MINUTES : 0)
}

/** "18:30" for 1110. Anything past midnight stops there. */
export function toTime(minutes: number) {
  const part = (value: number) => String(value).padStart(2, '0')
  const shown = Math.min(minutes, DAY_MINUTES) % DAY_MINUTES
  return `${part(Math.floor(shown / 60))}:${part(shown % 60)}`
}

/** "1 h 30 min", "45 min". */
export function durationLabel(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours > 0 && `${hours}\u00a0h`, (rest > 0 || hours === 0) && `${rest}\u00a0min`]
    .filter(Boolean)
    .join('\u00a0')
}

/** "9:00 to 10:30". */
export const timeRange = (start: string, end: string) =>
  `${formatTime(start)} to ${formatTime(end)}`

const listOf = (words: string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`

/** "Every day", "Every weekday", "Every Mon, Wed and Fri". */
export function repeatLabel(days: Weekday[], startsOn: 'mon' | 'sun') {
  if (days.length === 7) return 'Every day'
  const isWeekend = (day: Weekday) => day === 'sat' || day === 'sun'
  if (days.length === 5 && !days.some(isWeekend)) return 'Every weekday'
  const [only, ...others] = weekFrom(startsOn).filter((day) => days.includes(day))
  if (!only) return ''
  if (others.length === 0) return `Every ${weekdayName(only)}`
  return `Every ${listOf([only, ...others].map((day) => weekdayName(day, 'short')))}`
}

/** When a moment the API sent was, in the person's own time zone: "Yesterday, 18:30". */
export function momentLabel(moment: string, timeZone: string, today: string) {
  const time = new Intl.DateTimeFormat(locale(), { timeZone, hour: 'numeric', minute: '2-digit' })
  const date = new Date(moment)
  return `${dayLabel(todayIn(timeZone, date), today)}, ${time.format(date)}`
}

export const dueLabel = (due: Due, today: string) =>
  due.time ? `${dayLabel(due.date, today)}, ${formatTime(due.time)}` : dayLabel(due.date, today)

export function greeting(timeZone: string, now = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(now),
  )
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
  return 'Good evening'
}

// Browsers still report some zones by a retired name. These are the same zones.
const RENAMED_ZONES: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Europe/Kiev': 'Europe/Kyiv',
}
const currentName = (zone: string) => RENAMED_ZONES[zone] ?? zone

export const browserTimeZone = () =>
  currentName(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')

/** Every zone the browser knows, always including `selected`. */
export const timeZones = (selected: string) =>
  [...new Set([...Intl.supportedValuesOf('timeZone').map(currentName), 'UTC', selected])].sort()
