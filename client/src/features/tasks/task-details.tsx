import { FlagIcon, ListChecksIcon, RepeatIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { dueLabel, formatTime } from '@/lib/dates'
import type { Task, TaskPriority } from '@/lib/types'
import { PRIORITY_LABELS, STATUS_LABELS } from './labels'
import { repeatWord } from './repeat'

// Apart from the task row, because the landing page shows these without the row's buttons and
// their tooltips.

interface TaskDetailsProps {
  task: Task
  today: string
  hideDate?: boolean | undefined
  showStatus?: boolean
}

/** What there is to know about a task besides its title, as list items. */
export function TaskDetails({ task, today, hideDate, showStatus }: TaskDetailsProps) {
  const isLate = task.isOverdue && task.status !== 'completed'
  const subtasksDone = task.subtasks.filter((subtask) => subtask.isCompleted).length
  const time = task.due?.time && formatTime(task.due.time)
  const repeats = repeatWord(task)
  const due = task.due && (hideDate ? time : dueLabel(task.due, today))

  return (
    <>
      {due && (
        <li className={cn(isLate && 'font-semibold text-destructive')}>
          {isLate && 'Late: '}
          {due}
        </li>
      )}
      {repeats && (
        <li className="flex items-center gap-1.5">
          <RepeatIcon aria-hidden className="size-4" />
          {repeats}
        </li>
      )}
      {showStatus && <li>{STATUS_LABELS[task.status]}</li>}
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
    </>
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
