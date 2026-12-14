import { PlusIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { LoadError } from '@/components/ui/status'
import { TaskDetails } from '@/features/tasks/task-details'
import { addDays, daysBetween, longDate } from '@/lib/dates'
import { useSchedule, useTasks } from '@/lib/queries'
import { useBlockSheet } from './block-sheet-context'

const TASKS_SHOWN = 5
/** As far back as one request may look. */
const MAX_DAYS = 90

/** Open tasks due by a day that have no time set aside on it, or between today and then. */
export function TasksToPlan({ date, today }: { date: string; today: string }) {
  const { addBlock } = useBlockSheet()
  const tasks = useTasks(
    new URLSearchParams({ status: 'todo,in_progress', dueTo: date, sort: 'due', limit: '50' }),
  )
  const isFarOff = daysBetween(today, date) > MAX_DAYS
  const schedule = useSchedule(isFarOff ? addDays(date, -MAX_DAYS) : today, date)
  if (tasks.isPending || schedule.isPending) return null
  if (!tasks.data) {
    return (
      <LoadError
        className="px-0"
        title="Your open tasks didn’t load"
        error={tasks.error}
        onRetry={() => void tasks.refetch()}
      />
    )
  }

  const planned = new Set(schedule.data?.map((block) => block.task?.id))
  const unplanned = tasks.data.tasks.filter((task) => !planned.has(task.id))
  const shown = unplanned.slice(0, TASKS_SHOWN)
  if (shown.length === 0) return null

  return (
    <section aria-labelledby="to-plan-heading">
      <h2 id="to-plan-heading" className="text-xl">
        Not planned yet
      </h2>
      <p className="mt-1 text-muted-foreground">
        Open tasks due by {date === today ? 'today' : longDate(date)}.
      </p>
      <ul className="mt-2 divide-y">
        {shown.map((task) => (
          <li key={task.id} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="leading-snug font-medium break-words">{task.title}</p>
              <ul className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm text-muted-foreground">
                <TaskDetails task={task} today={today} />
              </ul>
            </div>
            <Button
              variant="outline"
              size="small"
              aria-label={`Plan time for “${task.title}”`}
              onClick={() => addBlock({ date, task })}
            >
              <PlusIcon aria-hidden weight="bold" />
              Plan
            </Button>
          </li>
        ))}
      </ul>
      {unplanned.length > shown.length && (
        <p className="mt-1 text-muted-foreground">
          And {unplanned.length - shown.length} more in{' '}
          <Link to="/tasks" className="text-link inline-block py-2.5">
            My Tasks
          </Link>
          .
        </p>
      )}
    </section>
  )
}
