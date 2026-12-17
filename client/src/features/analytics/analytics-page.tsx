import { cn } from 'cn'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ViewTabs } from '@/components/list-page'
import { PeriodHeader } from '@/components/period-header'
import { Card, LoadError, LoadingRows } from '@/components/ui/status'
import { progressLabel } from '@/features/goals/goal-periods'
import { ProgressBar } from '@/features/goals/goal-progress'
import { CategoryDot } from '@/features/tasks/task-details'
import { durationLabel } from '@/lib/dates'
import { useAnalytics, useUser } from '@/lib/queries'
import type { Analytics } from '@/lib/types'
import { useClock } from '@/lib/use-clock'
import {
  type AnalyticsState,
  type Bucket,
  bucketsOf,
  habitLabel,
  periodName,
  periodOf,
  periodSummary,
  periodTitle,
  plural,
  readAnalytics,
  stepFrom,
  toAddress,
  totalOf,
  VIEWS,
} from './analytics-view'
import { BarChart } from './bar-chart'

/** How a week or a month went, from what was finished, planned, tracked and kept up. */
export function AnalyticsPage() {
  const { timeZone, preferences } = useUser()
  const { weekStartsOn } = preferences
  const { today } = useClock(timeZone)
  const [search, setSearch] = useSearchParams()
  const state = readAnalytics(search, today)
  const { from, to } = periodOf(state, weekStartsOn)
  const analytics = useAnalytics(from, to)
  const title = periodTitle(state, weekStartsOn)
  const addressOf = (changes: Partial<AnalyticsState>) => toAddress({ ...state, ...changes }, today)

  return (
    <>
      <title>{`${title} · Analytics · EduTrack`}</title>
      <PeriodHeader
        page="Analytics"
        title={title}
        period={state.view}
        onToday={() => setSearch(addressOf({ date: today }))}
        onStep={(direction) => setSearch(addressOf({ date: stepFrom(state, direction, today) }))}
        summary={analytics.data && periodSummary(analytics.data)}
        isLoading={analytics.isPending}
      />
      <ViewTabs
        label="Analytics periods"
        views={VIEWS}
        current={state.view}
        addressOf={(view) => addressOf({ view })}
      />
      {analytics.isPending ? (
        <Card className="mt-4">
          <LoadingRows label={`Adding up ${title}`} />
        </Card>
      ) : !analytics.data ? (
        <Card className="mt-4">
          <LoadError
            title="Your analytics didn’t load"
            error={analytics.error}
            onRetry={() => void analytics.refetch()}
          />
        </Card>
      ) : (
        <Report
          data={analytics.data}
          state={state}
          name={periodName(state, weekStartsOn, today)}
          buckets={bucketsOf(analytics.data.days, state.view, weekStartsOn, today)}
        />
      )}
    </>
  )
}

interface ReportProps {
  data: Analytics
  state: AnalyticsState
  /** "this week", "last month". */
  name: string
  buckets: Bucket[]
}

function Report({ data, state, name, buckets }: ReportProps) {
  const per = state.view === 'week' ? 'day' : 'week'
  return (
    <div className="mt-4 grid gap-4">
      <Glance data={data} name={name} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel id="finished" title={`Finished each ${per}`}>
          {data.completed.total === 0 ? (
            <Empty>Nothing was marked done {name}.</Empty>
          ) : (
            <BarChart
              buckets={buckets}
              series={[
                {
                  name: 'Finished',
                  color: 'bg-primary',
                  valueOf: (bucket) => totalOf(bucket.days, 'completed'),
                  format: String,
                },
              ]}
            />
          )}
        </Panel>
        <TimePanel data={data} name={name} per={per} buckets={buckets} />
        <CategoriesPanel data={data} name={name} />
        <HabitsPanel data={data} name={name} />
        <GoalsPanel data={data} name={name} />
      </div>
    </div>
  )
}

/** The four numbers people look for first. The last two are about now, whatever the period. */
function Glance({ data, name }: { data: Analytics; name: string }) {
  const { completed, due, now } = data
  const figures = [
    {
      label: `Finished ${name}`,
      value: String(completed.total),
      note: `${plural(completed.tasks, 'task')}, ${completed.academicItems} coursework`,
    },
    {
      label: `Due ${name}`,
      value: due.percent === null ? '–' : `${due.percent}%`,
      note: due.total === 0 ? 'Nothing was due' : `${due.completed} of ${due.total} done`,
    },
    {
      label: 'Still to do now',
      value: String(now.open.total),
      note: `${plural(now.open.tasks, 'task')}, ${now.open.academicItems} coursework`,
    },
    {
      label: 'Overdue now',
      value: String(now.overdue.total),
      note:
        now.overdue.total === 0
          ? 'Nothing is late'
          : `${plural(now.overdue.tasks, 'task')}, ${now.overdue.academicItems} coursework`,
    },
  ]
  return (
    <Card aria-labelledby="glance-heading">
      <h2 id="glance-heading" className="sr-only">
        At a glance
      </h2>
      {/* Hairlines between the figures are the border colour showing through the gaps. */}
      <dl className="grid grid-cols-2 gap-px overflow-clip rounded-xl bg-border sm:grid-cols-4">
        {figures.map((figure) => (
          <div key={figure.label} className="grid content-start gap-0.5 bg-card px-5 py-4">
            <dt className="text-sm text-muted-foreground first-letter:uppercase">{figure.label}</dt>
            <dd className="text-3xl font-semibold tabular-nums">{figure.value}</dd>
            <dd className="text-sm text-muted-foreground">{figure.note}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

interface PanelProps {
  id: string
  title: string
  children: ReactNode
  className?: string
}

const Panel = ({ id, title, children, className }: PanelProps) => (
  <Card aria-labelledby={`${id}-heading`} className={cn('p-5', className)}>
    <h2 id={`${id}-heading`} className="text-xl">
      {title}
    </h2>
    {children}
  </Card>
)

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="mt-2 text-muted-foreground">{children}</p>
)

interface TimePanelProps {
  data: Analytics
  name: string
  per: string
  buckets: Bucket[]
}

/** Answers "did I put in the time I planned?" */
function TimePanel({ data, name, per, buckets }: TimePanelProps) {
  const { plannedMinutes, plannedDoneMinutes, trackedMinutes } = data.time
  return (
    <Panel id="time" title={`Planned and tracked each ${per}`}>
      {plannedMinutes + trackedMinutes === 0 ? (
        <Empty>
          No time was planned or tracked {name}. Plan time on the{' '}
          <Link to="/planner" className="text-link">
            Planner
          </Link>
          , and start the timer from the sidebar while you work.
        </Empty>
      ) : (
        <>
          <p className="mt-1 text-muted-foreground tabular-nums">
            {durationLabel(trackedMinutes)} tracked, {durationLabel(plannedMinutes)} planned
            {plannedMinutes > 0 &&
              (plannedDoneMinutes === 0
                ? ', none of it marked done'
                : `, ${durationLabel(plannedDoneMinutes)} of it marked done`)}
            .
          </p>
          <BarChart
            buckets={buckets}
            series={[
              {
                name: 'Planned',
                color: 'bg-foreground/25',
                valueOf: (bucket) => totalOf(bucket.days, 'plannedMinutes'),
                format: durationLabel,
              },
              {
                name: 'Tracked',
                color: 'bg-primary',
                valueOf: (bucket) => totalOf(bucket.days, 'trackedMinutes'),
                format: durationLabel,
              },
            ]}
          />
        </>
      )}
    </Panel>
  )
}

/** Where the work and the time went, by the categories tasks and blocks are given. */
function CategoriesPanel({ data, name }: { data: Analytics; name: string }) {
  const tracked = data.time.trackedMinutes
  return (
    <Panel id="categories" title="By category">
      {data.categories.length === 0 ? (
        <Empty>No finished tasks, planned blocks or tracked time {name}.</Empty>
      ) : (
        <ul className="mt-3 grid gap-4">
          {data.categories.map(({ category, completed, plannedMinutes, trackedMinutes }) => {
            const parts = [
              completed > 0 && `${completed} finished`,
              trackedMinutes > 0 && `${durationLabel(trackedMinutes)} tracked`,
              plannedMinutes > 0 && `${durationLabel(plannedMinutes)} planned`,
            ].filter(Boolean)
            return (
              <li key={category?.id ?? 'none'}>
                <p className="flex min-w-0 items-center gap-2 font-medium">
                  {category && <CategoryDot color={category.color} />}
                  <span className="truncate">{category?.name ?? 'No category'}</span>
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
                  {parts.join(', ')}
                </p>
                {tracked > 0 && (
                  <span
                    aria-hidden
                    className="mt-1.5 block h-2 overflow-clip rounded-full bg-foreground/10"
                  >
                    <span
                      className="block h-full rounded-full bg-primary"
                      style={{ width: `${(trackedMinutes / tracked) * 100}%` }}
                    />
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {tracked > 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          Bars show each category’s share of the time tracked.
        </p>
      )}
    </Panel>
  )
}

/** Answers "did I keep up my habits?" */
function HabitsPanel({ data, name }: { data: Analytics; name: string }) {
  return (
    <Panel id="habits" title="Habits">
      {data.habits.length === 0 ? (
        <Empty>
          No habits were due {name}.{' '}
          <Link to="/habits" className="text-link">
            Open Habits
          </Link>{' '}
          to add one.
        </Empty>
      ) : (
        <ul className="mt-3 grid gap-4">
          {data.habits.map((habit) => (
            <li key={habit.id}>
              <p className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate font-medium">{habit.name}</span>
                <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                  {habitLabel(habit)}
                </span>
              </p>
              <div
                role="progressbar"
                aria-label={`${habit.name}: ${habitLabel(habit)}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={habit.percent}
                className="mt-1.5 h-2 overflow-clip rounded-full bg-foreground/10"
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${habit.percent}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

/** The goals of the month or semester the period falls in. */
function GoalsPanel({ data, name }: { data: Analytics; name: string }) {
  return (
    <Panel id="goals" title="Goals">
      {data.goals.length === 0 ? (
        <Empty>
          No goals cover {name}.{' '}
          <Link to="/goals" className="text-link">
            Open Goals
          </Link>{' '}
          to set one for a month or a semester.
        </Empty>
      ) : (
        <ul className="mt-3 grid gap-4">
          {data.goals.map((goal) => (
            <li key={goal.id}>
              <p className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 font-medium break-words">{goal.title}</span>
                <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                  {progressLabel(goal)}
                </span>
              </p>
              <ProgressBar goal={goal} className="mt-1.5" />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
