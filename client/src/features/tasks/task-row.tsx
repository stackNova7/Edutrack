import { CaretRightIcon, CheckIcon, FlagIcon, ListChecksIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { dueLabel, formatTime } from '@/lib/dates'
import type { Task } from '@/lib/types'
import { PRIORITY_LABELS, STATUS_LABELS } from './labels'
import { useTaskSheet } from './task-sheet-context'
import { useCompleteTask } from './use-complete-task'

interface TaskRowProps {
  task: Task
  today: string
  /** Leaves out the date where the heading already says it, keeping the time. */
  hideDate?: boolean
}

/** One task in a list: tick it off on the left, open it by clicking anywhere else. */
export function TaskRow({ task, today, hideDate = false }: TaskRowProps) {
  const { editTask } = useTaskSheet()
  const { toggle, pendingStatus } = useCompleteTask()
  const isDone = (pendingStatus ?? task.status) === 'completed'
  const subtasksDone = task.subtasks.filter((subtask) => subtask.isCompleted).length
  const isPressing = task.priority === 'urgent' || task.priority === 'high'
  const time = task.due?.time && formatTime(task.due.time)
  const due = task.due && (hideDate ? time : dueLabel(task.due, today))

  return (
    <li className="relative flex items-start gap-1 py-2 pr-4 pl-2.5 transition-colors duration-150 hover:bg-secondary/60 sm:pr-5">
      <TickBox
        label={`Mark “${task.title}” as done`}
        checked={isDone}
        onChange={() => toggle(task)}
      />
      <div className="min-w-0 flex-1 py-2.5">
        <button
          type="button"
          onClick={() => editTask(task)}
          className={cn(
            // The button's hit area covers the whole row; the tick box sits above it.
            'block w-full text-left font-medium break-words after:absolute after:inset-0',
            isDone && 'text-muted-foreground line-through',
          )}
        >
          {task.title}
        </button>
        <ul className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground empty:hidden">
          {due && (
            <li className={cn(task.isOverdue && !isDone && 'font-semibold text-destructive')}>
              {task.isOverdue && !isDone && 'Late: '}
              {due}
            </li>
          )}
          {task.status === 'in_progress' && !isDone && <li>{STATUS_LABELS.in_progress}</li>}
          {/* Medium is what every task starts as, so only the others are worth a label. */}
          {task.priority !== 'medium' && (
            <li
              className={cn(
                'flex items-center gap-1.5',
                isPressing && 'font-medium text-foreground',
              )}
            >
              <FlagIcon aria-hidden weight={isPressing ? 'fill' : 'regular'} className="size-4" />
              <span>
                {PRIORITY_LABELS[task.priority]}
                <span className="sr-only"> priority</span>
              </span>
            </li>
          )}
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
        </ul>
      </div>
      <CaretRightIcon aria-hidden className="mt-3.5 size-4 shrink-0 text-muted-foreground" />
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

/** A round tick box with a 44px target. */
export function TickBox({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: () => void
}) {
  return (
    <label className="relative z-10 grid size-11 shrink-0 place-items-center">
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={onChange}
        className="peer size-6 appearance-none rounded-full border-2 border-input bg-card transition-colors duration-150 checked:border-primary checked:bg-primary hover:border-foreground checked:hover:border-primary"
      />
      <CheckIcon
        aria-hidden
        weight="bold"
        className="pointer-events-none absolute size-3.5 text-primary-foreground opacity-0 peer-checked:opacity-100"
      />
    </label>
  )
}
