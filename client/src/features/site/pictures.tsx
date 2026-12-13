import { BookOpenIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { Card } from '@/components/ui/status'
import { isFinished, TYPE_LABELS } from '@/features/academics/labels'
import { EntryMark, KindMark } from '@/features/calendar/entry'
import { byImportance, KIND_LABELS, kindOf, KINDS } from '@/features/calendar/calendar-view'
import { COLUMNS } from '@/features/tasks/board-moves'
import { STATUS_LABELS } from '@/features/tasks/labels'
import { TaskDetails } from '@/features/tasks/task-details'
import {
  dayLabel,
  dayNumber,
  daysBetween,
  dueLabel,
  formatDate,
  longDate,
  weeksOfMonth,
} from '@/lib/dates'
import type { CalendarEntry, Task } from '@/lib/types'

// Pictures of the app for the landing page, drawn with the app's own parts and the example
// planner. They are only for looking at, so there is nothing to click in them.

interface PlannerProps {
  today: string
  entries: CalendarEntry[]
}

type Coursework = Extract<CalendarEntry, { kind: 'academic' }>

const STAGES = [
  { title: 'To do', has: (item: Coursework) => !isFinished(item.status), dateIs: undefined },
  {
    title: 'Handed in, waiting for the result',
    has: (item: Coursework) => item.status === 'submitted',
    dateIs: 'Handed in',
  },
  {
    title: 'Completed',
    has: (item: Coursework) => item.status === 'completed' && item.type !== 'exam',
    dateIs: 'Completed',
  },
]

/** Coursework in the three stages it goes through. */
export function CourseworkPicture({ today, entries }: PlannerProps) {
  const coursework = entries.filter(
    (entry): entry is Coursework =>
      entry.kind === 'academic' && daysBetween(today, entry.due.date) <= 4,
  )
  return (
    <Card className="overflow-clip shadow-lift">
      {STAGES.map(({ title, has, dateIs }) => {
        const items = coursework.filter(has)
        return (
          <div key={title} className="border-t pt-4 pb-2 first:border-t-0">
            <h3 className="flex items-baseline justify-between gap-4 px-5 text-lg">
              {title}
              <span className="text-base font-normal tracking-normal text-muted-foreground tabular-nums">
                {items.length}
              </span>
            </h3>
            <ul>
              {items.map((item) => (
                <li key={item.id} className="px-5 py-2.5">
                  <p className={cn('font-medium', dateIs && 'text-muted-foreground')}>
                    {item.title}
                  </p>
                  <ul className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <li className={cn(item.isOverdue && 'font-semibold text-destructive')}>
                      {item.isOverdue && 'Late: '}
                      {dateIs
                        ? `${dateIs}: ${dayLabel(item.due.date, today)}`
                        : dueLabel(item.due, today)}
                    </li>
                    <li>{TYPE_LABELS[item.type]}</li>
                    <li className="flex items-center gap-1.5">
                      <BookOpenIcon aria-hidden className="size-4" />
                      {item.subject?.name}
                    </li>
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </Card>
  )
}

/** The three marks and what they mean. */
export const MarkKey = () => (
  <ul className="flex flex-wrap gap-x-6 gap-y-2 font-medium">
    {KINDS.map((kind) => (
      <li key={kind} className="flex items-center gap-2">
        <KindMark kind={kind} color={kind === 'task' ? '#2563eb' : undefined} />
        {KIND_LABELS[kind]}
      </li>
    ))}
  </ul>
)

/** This month with the example planner in it. Smaller windows get marks instead of titles. */
export function MonthPicture({ today, entries }: PlannerProps) {
  const weeks = weeksOfMonth(today, 'mon')
  return (
    <Card className="overflow-clip shadow-lift">
      <table className="w-full table-fixed border-collapse">
        <caption className="py-4 text-xl font-semibold tracking-[-0.03em]">
          {formatDate(today, { month: 'long', year: 'numeric' })}
        </caption>
        <thead>
          <tr>
            {weeks[0]?.map((date) => (
              <th key={date} scope="col" className="pb-2 text-sm font-medium text-muted-foreground">
                <span aria-hidden>{formatDate(date, { weekday: 'short' })}</span>
                <span className="sr-only">{formatDate(date, { weekday: 'long' })}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((date) => (
                <MonthDay
                  key={date}
                  {...{ date, today }}
                  entries={byImportance(entries.filter((entry) => entry.due.date === date))}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

function MonthDay({ date, today, entries }: PlannerProps & { date: string }) {
  const isOutside = date.slice(0, 7) !== today.slice(0, 7)
  const isToday = date === today
  return (
    <td
      className={cn(
        'h-16 border-t border-l p-1 align-top first:border-l-0 sm:h-20 lg:h-27',
        isOutside && 'bg-secondary/50',
      )}
    >
      <p
        className={cn(
          'grid h-7 w-fit min-w-7 place-items-center rounded-sm px-1 text-sm tabular-nums max-lg:mx-auto',
          isToday && 'bg-primary font-semibold text-primary-foreground',
          isOutside && !isToday && 'text-muted-foreground',
        )}
      >
        <span aria-hidden>{dayNumber(date)}</span>
        <span className="sr-only">{longDate(date)}</span>
      </p>
      <ul className="mt-0.5 grid gap-0.5 max-lg:flex max-lg:flex-wrap max-lg:justify-center max-lg:gap-0">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className={cn(
              'flex min-w-0 items-center gap-1 rounded-sm max-lg:shrink-0 lg:px-1.5 lg:py-0.5',
              entry.isDone
                ? 'text-muted-foreground max-lg:hidden'
                : {
                    exam: 'lg:bg-foreground lg:text-background',
                    coursework: 'lg:bg-secondary',
                    task: '',
                  }[kindOf(entry)],
              entry.isOverdue && 'font-semibold text-destructive',
            )}
          >
            <EntryMark entry={entry} />
            <span
              className={cn('text-sm max-lg:sr-only lg:truncate', entry.isDone && 'line-through')}
            >
              {entry.title}
            </span>
          </li>
        ))}
      </ul>
    </td>
  )
}

/** The task board. */
export const BoardPicture = ({ today, tasks }: { today: string; tasks: Task[] }) => (
  <div className="grid gap-3 sm:grid-cols-3">
    {COLUMNS.map((status) => {
      const column = tasks.filter((task) => task.status === status)
      return (
        <div key={status} className="rounded-xl bg-secondary p-2">
          <h3 className="flex items-baseline gap-2 px-2 pt-1.5 pb-2 text-lg">
            {STATUS_LABELS[status]}
            <span className="text-base font-normal tracking-normal text-muted-foreground tabular-nums">
              {column.length}
            </span>
          </h3>
          <ul className="grid gap-2">
            {column.map((task) => (
              <li key={task.id} className="rounded-lg border bg-card px-3.5 py-3">
                <p
                  className={cn(
                    'font-medium',
                    status === 'completed' && 'text-muted-foreground line-through',
                  )}
                >
                  {task.title}
                </p>
                <ul className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  <TaskDetails task={task} today={today} />
                </ul>
              </li>
            ))}
          </ul>
        </div>
      )
    })}
  </div>
)
