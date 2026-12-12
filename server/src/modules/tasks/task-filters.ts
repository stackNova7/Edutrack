import type { Prisma } from '../../generated/prisma/client.js'
import { containsText, dueConditions, idConditions } from '../../utils/list-query.js'
import type { TaskListQuery } from './tasks.schemas.js'

/** Past due and not completed. */
export const overdueTasks = (now: Date): Prisma.TaskWhereInput => ({
  dueAt: { lt: now },
  status: { not: 'completed' },
})

/** The tasks a list request asks for, always limited to the signed-in person's own. */
export function taskWhere(
  userId: string,
  query: TaskListQuery,
  zone: string,
  now: Date,
): Prisma.TaskWhereInput {
  const and: Prisma.TaskWhereInput[] = [
    { userId },
    { archivedAt: query.archived ? { not: null } : null },
  ]

  if (query.status) and.push({ status: { in: query.status } })
  if (query.priority) and.push({ priority: { in: query.priority } })

  if (query.categoryId) {
    and.push({ OR: idConditions(query.categoryId).map((categoryId) => ({ categoryId })) })
  }
  if (query.q) {
    and.push({ OR: [{ title: containsText(query.q) }, { description: containsText(query.q) }] })
  }
  for (const dueAt of dueConditions(query, zone, now)) and.push({ dueAt })
  if (query.view === 'overdue') and.push(overdueTasks(now))

  return { AND: and }
}

/**
 * Sort order for lists. Ties always fall back to creation order and then id, so paging
 * through a list never repeats or skips a task. Tasks without a due date come last.
 */
export function taskOrderBy(query: TaskListQuery): Prisma.TaskOrderByWithRelationInput[] {
  const byDueAsc = { dueAt: { sort: 'asc', nulls: 'last' } } as const
  const stable = [{ createdAt: 'asc' }, { id: 'asc' }] as const

  switch (query.sort) {
    case 'due':
      return [
        { dueAt: { sort: query.order ?? 'asc', nulls: 'last' } },
        { priority: 'desc' },
        ...stable,
      ]
    case 'priority':
      return [{ priority: query.order ?? 'desc' }, byDueAsc, ...stable]
    case 'created':
      return [{ createdAt: query.order ?? 'desc' }, { id: query.order ?? 'desc' }]
    case 'updated':
      return [{ updatedAt: query.order ?? 'desc' }, { id: query.order ?? 'desc' }]
  }
}
