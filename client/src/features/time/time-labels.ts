import { dayLabel, durationLabel, formatTime, timeRange } from '@/lib/dates'
import type { TimeEntry } from '@/lib/types'

const part = (value: number) => String(value).padStart(2, '0')

/** A running timer as a clock: "4:05", "1:04:05". */
export function elapsedLabel(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  const rest = part(whole % 60)
  return hours > 0 ? `${hours}:${part(minutes)}:${rest}` : `${minutes}:${rest}`
}

/** Time spent in words: "1 h 30 min", or "Under a minute". */
export const spentLabel = (seconds: number) =>
  seconds < 60 ? 'Under a minute' : durationLabel(Math.floor(seconds / 60))

/** What the time was for: its task, its label, or plain focus time. */
export const entryTitle = (entry: Pick<TimeEntry, 'task' | 'label'>) =>
  entry.task?.title ?? entry.label ?? 'Focus time'

/** "Today, 14:00 to 15:30", or "Since 23:30" while it runs. */
export function whenLabel(entry: TimeEntry, today: string) {
  const day = dayLabel(entry.date, today)
  if (entry.end === null) return `${day}, since ${formatTime(entry.start)}`
  return `${day}, ${timeRange(entry.start, entry.end)}`
}

/** How long a running timer has gone, at a moment. */
export const runningSeconds = (entry: Pick<TimeEntry, 'startedAt'>, now: number) =>
  (now - new Date(entry.startedAt).getTime()) / 1000

/** A starting point for time added by hand: the hour up to now, on five-minute marks. */
export function lastHour(time: string) {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  const end = hour * 60 + minute - (minute % 5)
  const start = Math.max(0, end - 60)
  const clock = (minutes: number) => `${part(Math.floor(minutes / 60))}:${part(minutes % 60)}`
  return { start: clock(start), end: clock(Math.max(end, start + 5)) }
}
