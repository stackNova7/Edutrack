import type { TaskChange } from '@/lib/queries'
import type { Task, TaskPage, TaskStatus } from '@/lib/types'
import { PRIORITIES } from './labels'

export const COLUMNS = ['todo', 'in_progress', 'completed'] as const satisfies TaskStatus[]

export type Columns = Record<TaskStatus, TaskPage>

// No date comes after every date, and no time after every time that day.
const dueKey = ({ due }: Task) => (due ? `${due.date} ${due.time ?? '24:00'}` : '~')

/** Whether `a` comes before `b` in a column of open tasks, the way the API sorts them. */
function isBefore(a: Task, b: Task) {
  if (dueKey(a) !== dueKey(b)) return dueKey(a) < dueKey(b)
  return PRIORITIES.indexOf(a.priority) < PRIORITIES.indexOf(b.priority)
}

function placed(task: Task, tasks: Task[]) {
  // Finished work shows the newest first.
  if (task.status === 'completed') return [task, ...tasks]
  const next = tasks.findIndex((other) => isBefore(task, other))
  const index = next < 0 ? tasks.length : next
  return [...tasks.slice(0, index), task, ...tasks.slice(index)]
}

/**
 * The columns with the changes that are still being saved, so a task sits where it was dropped
 * right away. Once the API has the change it sends the same columns; if it refuses, the change
 * is no longer in the list and the task is back where it was.
 */
export function withMoves(columns: Columns, changes: Pick<TaskChange, 'id' | 'status'>[]) {
  const shown = { ...columns }
  for (const { id, status } of changes) {
    const from = COLUMNS.find((column) => shown[column].tasks.some((task) => task.id === id))
    const task = from && shown[from].tasks.find((other) => other.id === id)
    if (!status || !task || from === status) continue

    const source = shown[from]
    shown[from] = {
      ...source,
      tasks: source.tasks.filter((other) => other !== task),
      total: source.total - 1,
    }
    const target = shown[status]
    shown[status] = {
      ...target,
      tasks: placed({ ...task, status }, target.tasks),
      total: target.total + 1,
    }
  }
  return shown
}
