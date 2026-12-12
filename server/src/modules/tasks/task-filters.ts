import type { Prisma } from '../../generated/prisma/client.js'
import { startOfDay } from '../../lib/time-zones.js'
import type { TaskListQuery } from './tasks.schemas.js'

/** LIKE treats % and _ as wildcards; a search for "100%" should match those characters. */
const escapeLike = (text: string) => text.replace(/[\\%_]/g, (char) => `\\${char}`)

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
    const ids = query.categoryId.filter((id) => id !== 'none')
    const either: Prisma.TaskWhereInput[] = []
    if (ids.length > 0) either.push({ categoryId: { in: ids } })
    if (query.categoryId.includes('none')) either.push({ categoryId: null })
    and.push({ OR: either })
  }

  if (query.q) {
    const pattern = escapeLike(query.q)
    and.push({
      OR: [
        { title: { contains: pattern, mode: 'insensitive' } },
        { description: { contains: pattern, mode: 'insensitive' } },
      ],
    })
  }

  switch (query.view) {
    case 'today':
      and.push({ dueAt: { gte: startOfDay(zone, now), lt: startOfDay(zone, now, 1) } })
      break
    case 'upcoming':
      and.push({
        dueAt: { gte: startOfDay(zone, now, 1), lt: startOfDay(zone, now, 1 + query.days) },
      })
      break
    case 'overdue':
      and.push({ dueAt: { lt: now }, status: { not: 'completed' } })
      break
  }

  if (query.dueFrom) and.push({ dueAt: { gte: startOfDay(zone, query.dueFrom) } })
  if (query.dueTo) and.push({ dueAt: { lt: startOfDay(zone, query.dueTo, 1) } })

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
