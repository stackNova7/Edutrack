import type { Prisma } from '../../generated/prisma/client.js'
import { localDue } from '../../lib/time-zones.js'

export const subtaskSelect = {
  id: true,
  title: true,
  isCompleted: true,
  position: true,
} satisfies Prisma.SubtaskSelect

export const subtaskOrder = [
  { position: 'asc' },
  { id: 'asc' },
] satisfies Prisma.SubtaskOrderByWithRelationInput[]

export const taskSelect = {
  id: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  categoryId: true,
  category: { select: { id: true, name: true, color: true } },
  dueAt: true,
  dueHasTime: true,
  completedAt: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  subtasks: { select: subtaskSelect, orderBy: subtaskOrder },
} satisfies Prisma.TaskSelect

type TaskRow = Prisma.TaskGetPayload<{ select: typeof taskSelect }>

/**
 * A task as the API sends it. `due` is given both as the person reads it (date and
 * optional time in their zone) and as an exact moment, so clients never do zone maths.
 */
export function toTaskView(task: TaskRow, zone: string, now: Date) {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    categoryId: task.categoryId,
    category: task.category,
    due: task.dueAt ? { ...localDue(task.dueAt, task.dueHasTime, zone), at: task.dueAt } : null,
    isOverdue: task.dueAt !== null && task.dueAt < now && task.status !== 'completed',
    completedAt: task.completedAt,
    archived: task.archivedAt !== null,
    archivedAt: task.archivedAt,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    subtasks: task.subtasks,
  }
}

export type TaskView = ReturnType<typeof toTaskView>
