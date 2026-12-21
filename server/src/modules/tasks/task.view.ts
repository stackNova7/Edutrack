import type { Prisma } from '../../generated/prisma/client.js'
import { dueView } from '../../utils/due.js'
import { repeatView } from './repeat.js'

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
  repeatUnit: true,
  repeatDays: true,
  repeatMonthDay: true,
  repeatUntil: true,
  createdAt: true,
  updatedAt: true,
  subtasks: { select: subtaskSelect, orderBy: subtaskOrder },
} satisfies Prisma.TaskSelect

type TaskRow = Prisma.TaskGetPayload<{ select: typeof taskSelect }>

export const isTaskOverdue = (task: Pick<TaskRow, 'dueAt' | 'status'>, now: Date) =>
  task.dueAt !== null && task.dueAt < now && task.status !== 'completed'

/** A task as the API sends it. */
export function toTaskView(task: TaskRow, zone: string, now: Date) {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    categoryId: task.categoryId,
    category: task.category,
    due: dueView(task, zone),
    isOverdue: isTaskOverdue(task, now),
    repeat: repeatView(task),
    completedAt: task.completedAt,
    archived: task.archivedAt !== null,
    archivedAt: task.archivedAt,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    subtasks: task.subtasks,
  }
}

export type TaskView = ReturnType<typeof toTaskView>
