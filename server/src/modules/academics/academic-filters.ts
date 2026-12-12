import type { Prisma } from '../../generated/prisma/client.js'
import { containsText, dueConditions, idConditions } from '../../utils/list-query.js'
import type { AcademicListQuery } from './academic-items.schemas.js'
import { OPEN_STATUSES } from './academic-status.js'

/** The same rule as isItemOverdue, for queries. */
export const overdueItems = (now: Date): Prisma.AcademicItemWhereInput => ({
  dueAt: { lt: now },
  status: { in: OPEN_STATUSES },
  type: { not: 'exam' },
})

/** The items a list request asks for, always limited to the signed-in person's own. */
export function academicWhere(
  userId: string,
  query: AcademicListQuery,
  zone: string,
  now: Date,
): Prisma.AcademicItemWhereInput {
  const and: Prisma.AcademicItemWhereInput[] = [{ userId }]

  if (query.type) and.push({ type: { in: query.type } })
  if (query.status) and.push({ status: { in: query.status } })
  if (query.subjectId) {
    and.push({ OR: idConditions(query.subjectId).map((subjectId) => ({ subjectId })) })
  }
  if (query.q) {
    const text = containsText(query.q)
    and.push({ OR: [{ title: text }, { instructions: text }, { notes: text }] })
  }
  for (const dueAt of dueConditions(query, zone, now)) and.push({ dueAt })
  if (query.view === 'overdue') and.push(overdueItems(now))

  return { AND: and }
}

/** Ties fall back to creation order and then id, so paging never repeats or skips an item. */
export function academicOrderBy(
  query: AcademicListQuery,
): Prisma.AcademicItemOrderByWithRelationInput[] {
  const newestFirst = query.order ?? 'desc'
  switch (query.sort) {
    case 'due':
      return [
        { dueAt: { sort: query.order ?? 'asc', nulls: 'last' } },
        { createdAt: 'asc' },
        { id: 'asc' },
      ]
    // Completion history. With status=submitted it becomes the hand-in history.
    case 'completed':
      return [
        { completedAt: { sort: newestFirst, nulls: 'last' } },
        { submittedAt: { sort: newestFirst, nulls: 'last' } },
        { id: newestFirst },
      ]
    case 'created':
      return [{ createdAt: newestFirst }, { id: newestFirst }]
    case 'updated':
      return [{ updatedAt: newestFirst }, { id: newestFirst }]
  }
}
