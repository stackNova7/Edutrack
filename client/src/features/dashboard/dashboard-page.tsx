import { BookOpenIcon, CaretRightIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { Fragment } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Card, EmptyState, LoadError, LoadingRows } from '@/components/ui/status'
import { ItemRow } from '@/features/academics/item-row'
import { isFinished, TYPE_LABELS } from '@/features/academics/labels'
import { useOpenEntry } from '@/features/calendar/use-open-entry'
import { CategoryDot } from '@/features/tasks/task-details'
import { TaskRow } from '@/features/tasks/task-row'
import { addDays, dayLabel, formatTime, greeting, longDate, todayIn } from '@/lib/dates'
import { useAcademicItems, useCalendar, useCreateTask, useDashboard, useUser } from '@/lib/queries'
import type { CalendarEntry, Dashboard } from '@/lib/types'
import { QuickAdd } from './quick-add'
import { GoalsNow } from './goals-now'
import { TodaysHabits } from './todays-habits'
import { TodaysPlan } from './todays-plan'
import { WeekProgress } from './week-progress'

const COURSEWORK_TODAY = new URLSearchParams({ view: 'today', limit: '50' })

export function DashboardPage() {
  const user = useUser()
  const dashboard = useDashboard()
  const { data } = dashboard
  const today = data?.date ?? todayIn(user.timeZone)

  return (
    <>
      <title>Dashboard · EduTrack</title>
      <h1 className="text-3xl break-words md:text-4xl">
        {greeting(user.timeZone)}, {user.name.trim().split(/\s+/)[0]}
      </h1>
      <p className="mt-1.5 text-muted-foreground md:text-lg">{longDate(today)}</p>
      {data && data.overdue.total > 0 && <LateNotice overdue={data.overdue} />}

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1.6fr_1fr]">
        <Today dashboard={dashboard} today={today} />
        <div className="grid min-w-0 gap-9 lg:pt-5">
          <TodaysPlan />
          <TodaysHabits />
          <GoalsNow />
          {data && <WeekProgress week={data.week} today={today} />}
          <ComingUp today={today} />
        </div>
      </div>
    </>
  )
}

function LateNotice({ overdue }: { overdue: Dashboard['overdue'] }) {
  const late = [
    { count: overdue.tasks, nouns: ['task', 'tasks'], to: '/tasks?view=late' },
    {
      count: overdue.academicItems,
      nouns: ['piece of coursework', 'pieces of coursework'],
      to: '/academics?view=late',
    },
  ].filter(({ count }) => count > 0)
  return (
    <p className="mt-3 flex items-center gap-2">
      <WarningCircleIcon aria-hidden weight="fill" className="size-5 shrink-0 text-destructive" />
      <span>
        Late:{' '}
        {late.map(({ count, nouns, to }, index) => (
          <Fragment key={to}>
            {index > 0 && ' and '}
            <Link to={to} className="text-link inline-block py-2.5">
              {count} {count === 1 ? nouns[0] : nouns[1]}
            </Link>
          </Fragment>
        ))}
      </span>
    </p>
  )
}

interface TodayProps {
  dashboard: ReturnType<typeof useDashboard>
  today: string
}

/** Coursework and tasks due today. The screen's one raised card: people open the app for it. */
function Today({ dashboard, today }: TodayProps) {
  const { timeZone } = useUser()
  const createTask = useCreateTask()
  const coursework = useAcademicItems(COURSEWORK_TODAY)
  const items = coursework.data?.items ?? []
  const tasks = dashboard.data?.today
  const total = (tasks?.total ?? 0) + items.length
  const done = (tasks?.completed ?? 0) + items.filter((item) => isFinished(item.status)).length

  return (
    <Card aria-labelledby="today-heading" className="min-w-0 overflow-clip shadow-lift">
      <div className="flex items-baseline justify-between gap-4 px-5 pt-5">
        <h2 id="today-heading" className="text-2xl">
          Today
        </h2>
        {tasks && coursework.data && total > 0 && (
          <p className="text-muted-foreground tabular-nums">
            {done} of {total} done
          </p>
        )}
      </div>
      <QuickAdd
        onAdd={async (title) => {
          await createTask.mutateAsync({ title, due: { date: today } })
          toast.success(`“${title}” added to today`)
        }}
      />
      <div className="border-t">
        {dashboard.isPending || coursework.isPending ? (
          <LoadingRows label="Loading what’s due today" />
        ) : !tasks || !coursework.data ? (
          <LoadError
            title="Today didn’t load"
            error={dashboard.error ?? coursework.error}
            onRetry={() => void Promise.all([dashboard.refetch(), coursework.refetch()])}
          />
        ) : total === 0 ? (
          <EmptyState title="Nothing is due today. Add a task above and it lands here." />
        ) : (
          <ul className="divide-y">
            {items.map((item) => (
              <ItemRow key={item.id} item={item} today={today} timeZone={timeZone} onTodayCard />
            ))}
            {tasks.tasks.map((task) => (
              <TaskRow key={task.id} task={task} today={today} hideDate />
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

const DAYS_AHEAD = 7
const ENTRIES_SHOWN = 6

/** Open tasks and coursework for the next 7 days, after today. */
function ComingUp({ today }: { today: string }) {
  const calendar = useCalendar(addDays(today, 1), addDays(today, DAYS_AHEAD))
  const open = calendar.data?.entries.filter((entry) => !entry.isDone) ?? []
  const shown = open.slice(0, ENTRIES_SHOWN)
  const days = [...new Set(shown.map((entry) => entry.due.date))]
  const { openEntry, openingId } = useOpenEntry()
  const lists = [
    { kind: 'task', label: 'All tasks', to: '/tasks?view=week' },
    { kind: 'academic', label: 'All coursework', to: '/academics?view=week' },
  ].filter(({ kind }) => open.some((entry) => entry.kind === kind))

  return (
    <section aria-labelledby="coming-up-heading">
      <h2 id="coming-up-heading" className="text-xl">
        Next 7 days
      </h2>
      {calendar.isPending ? (
        <div className="-mx-5 mt-2">
          <LoadingRows label="Loading what’s coming up" rows={3} />
        </div>
      ) : !calendar.data ? (
        <LoadError
          className="px-0"
          title="Your next days didn’t load"
          error={calendar.error}
          onRetry={() => void calendar.refetch()}
        />
      ) : shown.length === 0 ? (
        <p className="mt-1 text-muted-foreground">
          Nothing due yet. Tasks and coursework you give a date this week will line up here.
        </p>
      ) : (
        <>
          <dl className="mt-2 grid gap-1">
            {days.map((date) => (
              <div key={date} className="grid grid-cols-[6.5rem_1fr] gap-x-1">
                <dt className="py-2 leading-snug font-medium text-muted-foreground">
                  {dayLabel(date, today)}
                </dt>
                {shown
                  .filter((entry) => entry.due.date === date)
                  .map((entry) => (
                    <dd key={entry.id} className="col-start-2 min-w-0">
                      <UpcomingEntry
                        entry={entry}
                        isOpening={openingId === entry.id}
                        onOpen={() => openEntry(entry)}
                      />
                    </dd>
                  ))}
              </div>
            ))}
          </dl>
          {open.length > shown.length && (
            <p className="mt-3 text-muted-foreground">
              And {open.length - shown.length} more by {dayLabel(addDays(today, DAYS_AHEAD), today)}
              .
            </p>
          )}
          <p className="mt-1 flex flex-wrap gap-x-5">
            {lists.map(({ label, to }) => (
              <Link key={to} to={to} className="text-link py-2.5">
                {label}
              </Link>
            ))}
          </p>
        </>
      )}
    </section>
  )
}

interface UpcomingEntryProps {
  entry: CalendarEntry
  isOpening: boolean
  onOpen: () => void
}

function UpcomingEntry({ entry, isOpening, onOpen }: UpcomingEntryProps) {
  const time = entry.due.time && formatTime(entry.due.time)
  const group =
    entry.kind === 'task'
      ? entry.category?.name
      : [TYPE_LABELS[entry.type], entry.subject?.name].filter(Boolean).join(', ')
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-busy={isOpening}
      className={cn(
        'flex min-h-11 w-full items-start gap-2 rounded-md px-2 py-2 text-left transition-colors duration-150 hover:bg-foreground/7 active:bg-foreground/12',
        isOpening && 'opacity-60 transition-opacity delay-200',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 leading-snug break-words">{entry.title}</span>
        {(time || group) && (
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            {time && <span>{time}</span>}
            {group && (
              <span className="flex gap-1.5">
                {/* As tall as the first line of text, so it stays there when the text wraps. */}
                <span className="flex h-5 items-center">
                  {entry.kind === 'academic' ? (
                    <BookOpenIcon aria-hidden className="size-4" />
                  ) : (
                    entry.category && <CategoryDot color={entry.category.color} />
                  )}
                </span>
                {group}
              </span>
            )}
          </span>
        )}
      </span>
      <CaretRightIcon aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground" />
    </button>
  )
}
