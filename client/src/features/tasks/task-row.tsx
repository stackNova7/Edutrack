import { ArchiveIcon, FlagIcon, ListChecksIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { TickRow } from '@/components/tick-row'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { dueLabel, formatTime } from '@/lib/dates'
import type { Task, TaskPriority } from '@/lib/types'
import { PRIORITY_LABELS, STATUS_LABELS } from './labels'
import { useTaskSheet } from './task-sheet-context'
import { useArchiveTask } from './use-archive-task'
import { useTaskStatus } from './use-task-status'

interface TaskRowProps {
  task: Task
  today: string
  /** Leaves out the date where the heading already says it, keeping the time. */
  hideDate?: boolean
  /** Adds a button that puts the task away. */
  canArchive?: boolean
}

/** One task in a list. */
export function TaskRow({ task, today, hideDate, canArchive = false }: TaskRowProps) {
  const { editTask } = useTaskSheet()
  const { toggle, pendingStatus } = useTaskStatus()
  const { setArchived, isPending } = useArchiveTask()
  const status = pendingStatus ?? task.status

  return (
    <TickRow
      title={task.title}
      tick={{ label: `Mark “${task.title}” as done`, onTick: () => toggle(task) }}
      isDone={status === 'completed'}
      onOpen={() => editTask(task)}
      sideAction={
        canArchive && (
          <IconButton
            label={`Archive “${task.title}”`}
            className="text-muted-foreground"
            aria-disabled={isPending}
            onClick={() => {
              if (!isPending) void setArchived(task, true)
            }}
          >
            <ArchiveIcon aria-hidden />
          </IconButton>
        )
      }
    >
      <TaskDetails
        task={{ ...task, status }}
        today={today}
        hideDate={hideDate}
        showStatus={status === 'in_progress'}
      />
    </TickRow>
  )
}

/** One task in the archive: it can be looked at, changed or brought back, not ticked off. */
export function ArchivedRow({ task, today }: Pick<TaskRowProps, 'task' | 'today'>) {
  const { editTask } = useTaskSheet()
  const { setArchived, isPending } = useArchiveTask()
  return (
    <TickRow
      title={task.title}
      isDone={task.status === 'completed'}
      onOpen={() => editTask(task)}
      sideAction={
        <Button
          variant="outline"
          size="small"
          aria-disabled={isPending}
          onClick={() => {
            if (!isPending) void setArchived(task, false)
          }}
        >
          Restore
          <span className="sr-only">: {task.title}</span>
        </Button>
      }
    >
      <TaskDetails task={task} today={today} showStatus />
    </TickRow>
  )
}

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
  const due = task.due && (hideDate ? time : dueLabel(task.due, today))

  return (
    <>
      {due && (
        <li className={cn(isLate && 'font-semibold text-destructive')}>
          {isLate && 'Late: '}
          {due}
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
