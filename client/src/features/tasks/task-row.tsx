import { FlagIcon, ListChecksIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { TickRow } from '@/components/tick-row'
import { dueLabel, formatTime } from '@/lib/dates'
import type { Task, TaskPriority } from '@/lib/types'
import { PRIORITY_LABELS, STATUS_LABELS } from './labels'
import { useTaskSheet } from './task-sheet-context'
import { useCompleteTask } from './use-complete-task'

interface TaskRowProps {
  task: Task
  today: string
  /** Leaves out the date where the heading already says it, keeping the time. */
  hideDate?: boolean
}

/** One task in a list. */
export function TaskRow({ task, today, hideDate = false }: TaskRowProps) {
  const { editTask } = useTaskSheet()
  const { toggle, pendingStatus } = useCompleteTask()
  const isDone = (pendingStatus ?? task.status) === 'completed'
  const subtasksDone = task.subtasks.filter((subtask) => subtask.isCompleted).length
  const time = task.due?.time && formatTime(task.due.time)
  const due = task.due && (hideDate ? time : dueLabel(task.due, today))

  return (
    <TickRow
      title={task.title}
      tickLabel={`Mark “${task.title}” as done`}
      isDone={isDone}
      onTick={() => toggle(task)}
      onOpen={() => editTask(task)}
    >
      {due && (
        <li className={cn(task.isOverdue && !isDone && 'font-semibold text-destructive')}>
          {task.isOverdue && !isDone && 'Late: '}
          {due}
        </li>
      )}
      {task.status === 'in_progress' && !isDone && <li>{STATUS_LABELS.in_progress}</li>}
      <Priority priority={task.priority} />
      {task.category && (
        <li className="flex min-w-0 items-center gap-1.5">
          <CategoryDot color={task.category.color} />
          <span className="truncate">{task.category.name}</span>
        </li>
      )}
      {task.subtasks.length > 0 && (
        <li className="flex items-center gap-1.5">
          <ListChecksIcon aria-hidden className="size-4" />
          {subtasksDone} of {task.subtasks.length}
          <span className="sr-only"> subtasks done</span>
        </li>
      )}
    </TickRow>
  )
}

/** Medium is what every task starts as, so only the others are worth a label. */
export function Priority({ priority }: { priority: TaskPriority }) {
  if (priority === 'medium') return null
  const isPressing = priority === 'urgent' || priority === 'high'
  return (
    <li className={cn('flex items-center gap-1.5', isPressing && 'font-medium text-foreground')}>
      <FlagIcon aria-hidden weight={isPressing ? 'fill' : 'regular'} className="size-4" />
      <span>
        {PRIORITY_LABELS[priority]}
        <span className="sr-only"> priority</span>
      </span>
    </li>
  )
}

/** The person's own colour for a category. The name is always beside it. */
export const CategoryDot = ({ color }: { color: string }) => (
  <span
    aria-hidden
    className="size-2.5 shrink-0 rounded-full ring-1 ring-foreground/25"
    style={{ backgroundColor: color }}
  />
)
