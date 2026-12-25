import { TYPE_LABELS } from '@/features/academics/labels'
import { dueLabel, formatTime } from '@/lib/dates'
import type { Reminder } from '@/lib/types'

/** "2 due today, 1 late", leaving out what there is none of. */
export function summaryTitle({ dueCount, lateCount }: { dueCount: number; lateCount: number }) {
  const due = dueCount > 0 && `${dueCount} due today`
  const late = lateCount > 0 && `${lateCount} late`
  return [due, late].filter(Boolean).join(', ')
}

export function reminderTitle(reminder: Reminder) {
  if (reminder.kind === 'summary') return summaryTitle(reminder)
  return reminder.kind === 'block' ? reminder.block.title : reminder.work.title
}

/** What a reminder says under its title, for a person whose date and time are these. */
export function reminderDetail(reminder: Reminder, today: string, time: string) {
  if (reminder.kind === 'summary') return 'Your morning summary'
  if (reminder.kind === 'block') {
    const { date, start } = reminder.block
    const hasStarted = date < today || (date === today && start <= time)
    return `${hasStarted ? 'Started' : 'Starts'} at ${formatTime(start)}`
  }
  const { type, due } = reminder.work
  const when = dueLabel(due, today)
  if (reminder.kind === 'late') return `Late: ${when}`
  // An exam takes place rather than being due.
  return type === 'exam' ? `${TYPE_LABELS.exam}: ${when}` : `Due: ${when}`
}
