import { ArchiveIcon } from '@phosphor-icons/react'
import { TickRow } from '@/components/tick-row'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import type { Task } from '@/lib/types'
import { TaskDetails } from './task-details'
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
