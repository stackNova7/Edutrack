import { dayNumber, weekdayOf } from '@/lib/dates'
import type { Task, TaskRepeat, Weekday } from '@/lib/types'

/** A repeat while it's being filled in. Days nobody picked yet follow the due date. */
export interface RepeatDraft {
  every: 'never' | TaskRepeat['every']
  days: Weekday[] | null
  monthDay: number | null
  /** The last day, or '' for no end. */
  until: string
}

export const draftOf = (repeat: TaskRepeat | null | undefined): RepeatDraft => ({
  every: repeat?.every ?? 'never',
  days: repeat?.every === 'week' ? repeat.days : null,
  monthDay: repeat?.every === 'month' ? repeat.day : null,
  until: repeat?.until ?? '',
})

export const daysOf = ({ days }: RepeatDraft, dueDate: string): Weekday[] =>
  days ?? (dueDate ? [weekdayOf(dueDate)] : [])

export const monthDayOf = ({ monthDay }: RepeatDraft, dueDate: string) =>
  monthDay ?? (dueDate ? dayNumber(dueDate) : 1)

/** What gets saved: null when it doesn't repeat. */
export function repeatOf(draft: RepeatDraft, dueDate: string): TaskRepeat | null {
  const until = draft.until || null
  if (draft.every === 'week') return { every: 'week', days: daysOf(draft, dueDate), until }
  if (draft.every === 'month') return { every: 'month', day: monthDayOf(draft, dueDate), until }
  return null
}

export function repeatProblem(draft: RepeatDraft, dueDate: string) {
  // Without a due date, that field says what's missing.
  if (draft.every === 'never' || !dueDate) return undefined
  if (draft.every === 'week' && daysOf(draft, dueDate).length === 0) {
    return 'Choose at least one day.'
  }
  if (draft.until && draft.until < dueDate) return 'Choose a last day on or after the due date.'
}

/** How often an open task repeats, in a word. A finished one has passed its repeat on. */
export function repeatWord({ repeat, status }: Pick<Task, 'repeat' | 'status'>) {
  if (!repeat || status === 'completed') return null
  if (repeat.every === 'month') return 'Monthly'
  return repeat.days.length === 7 ? 'Daily' : 'Weekly'
}
