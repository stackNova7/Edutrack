import type { AcademicItemType, AcademicStatus } from '../../generated/prisma/client.js'

/** Still to do. Submitted work is out of the student's hands, so it counts as done. */
export const OPEN_STATUSES: AcademicStatus[] = ['todo', 'in_progress']

export const isOpen = (status: AcademicStatus) => OPEN_STATUSES.includes(status)

interface StatusFields {
  status: AcademicStatus
  submittedAt: Date | null
  completedAt: Date | null
}

/**
 * The dates that go with a status change: handing in sets submittedAt, completing sets
 * completedAt and keeps the hand-in date, and reopening clears both.
 */
export function changeStatus(current: StatusFields, next: AcademicStatus, now: Date): StatusFields {
  if (next === current.status) return current
  if (isOpen(next)) return { status: next, submittedAt: null, completedAt: null }
  if (next === 'submitted') {
    return { status: next, submittedAt: current.submittedAt ?? now, completedAt: null }
  }
  return { status: next, submittedAt: current.submittedAt, completedAt: now }
}

export const NEW_ITEM: StatusFields = { status: 'todo', submittedAt: null, completedAt: null }

/** You sit an exam rather than hand it in. */
export const statusFitsType = (type: AcademicItemType, status: AcademicStatus) =>
  !(type === 'exam' && status === 'submitted')

/**
 * Past its deadline and still open. An exam date that has gone by isn't a missed deadline,
 * so exams are never overdue.
 */
export const isItemOverdue = (
  item: { type: AcademicItemType; status: AcademicStatus; dueAt: Date | null },
  now: Date,
) => item.type !== 'exam' && isOpen(item.status) && item.dueAt !== null && item.dueAt < now
