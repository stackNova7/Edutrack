import { PlusIcon } from '@phosphor-icons/react'
import { useSearchParams } from 'react-router'
import { DayTabLink, WeekStrip } from '@/components/day-tab'
import { PeriodHeader } from '@/components/period-header'
import { Button } from '@/components/ui/button'
import { Card, EmptyState, LoadError, LoadingRows } from '@/components/ui/status'
import { dayTitle, distanceLabel, readDate } from '@/features/calendar/calendar-view'
import { addDays, durationLabel, longDate, weekdayName, weekdayOf, weekOf } from '@/lib/dates'
import { useSchedule, useUser } from '@/lib/queries'
import type { Block } from '@/lib/types'
import { DayTime } from '@/features/time/day-time'
import { useClock } from '@/lib/use-clock'
import { useBlockSheet } from './block-sheet-context'
import { DayBalance } from './day-balance'
import { DayTimeline } from './day-timeline'
import { plannerAddress } from './planner-address'
import { TasksToPlan } from './tasks-to-plan'
import { daySummary, plannedMinutes, shortHours } from './timeline'

/** One day's plan: its time blocks in order, and how much of them got done. */
export function PlannerPage() {
  const { timeZone, preferences } = useUser()
  const { today, time } = useClock(timeZone)
  const { addBlock } = useBlockSheet()
  const [search, setSearch] = useSearchParams()
  const date = readDate(search, today)
  // The whole week, so the days beside this one open at once.
  const week = weekOf(date, preferences.weekStartsOn)
  const schedule = useSchedule(week[0] ?? date, week[6] ?? date)
  const blocksOn = (day: string) => schedule.data?.filter((block) => block.date === day) ?? []
  const blocks = blocksOn(date)
  const title = dayTitle(date, today)

  return (
    <>
      <title>{`${title} · Planner · EduTrack`}</title>
      <PeriodHeader
        page="Planner"
        title={title}
        period="day"
        onToday={() => setSearch('')}
        onStep={(direction) => setSearch(plannerAddress(addDays(date, direction), today).search)}
        summary={schedule.data && daySummary(blocks)}
        isLoading={schedule.isPending}
      />
      <div className="mt-4 grid items-start gap-x-8 gap-y-9 lg:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0">
          <nav aria-label="Days of this week">
            <WeekStrip className="border-0 px-1 sm:px-6">
              {week.map((day) => (
                <li key={day}>
                  <DayTabLink
                    date={day}
                    today={today}
                    to={plannerAddress(day, today)}
                    isOpen={day === date}
                    description={describeDay(day, today, blocksOn(day))}
                  >
                    <PlannedTime blocks={blocksOn(day)} />
                  </DayTabLink>
                </li>
              ))}
            </WeekStrip>
          </nav>
          <Card aria-labelledby="day-heading" className="overflow-clip">
            <div className="flex min-h-15 items-center justify-between gap-3 py-2 pr-2 pl-5">
              <h2 id="day-heading" className="text-lg leading-snug">
                {distanceLabel(date, today)}
              </h2>
              {blocks.length > 0 && (
                <Button variant="ghost" size="small" onClick={() => addBlock({ date })}>
                  <PlusIcon aria-hidden weight="bold" />
                  Add block
                </Button>
              )}
            </div>
            {schedule.isPending ? (
              <LoadingRows label={`Loading the plan for ${longDate(date)}`} />
            ) : !schedule.data ? (
              <LoadError
                title="Your plan didn’t load"
                error={schedule.error}
                onRetry={() => void schedule.refetch()}
              />
            ) : blocks.length === 0 ? (
              <NothingPlanned date={date} isPast={date < today} />
            ) : (
              <DayTimeline date={date} blocks={blocks} now={date === today ? time : undefined} />
            )}
          </Card>
        </div>
        {schedule.data && (
          <div className="grid min-w-0 gap-9 lg:pt-5">
            {blocks.length > 0 && date <= today && <DayBalance blocks={blocks} />}
            {date <= today && <DayTime date={date} />}
            {date >= today && <TasksToPlan date={date} today={today} />}
          </div>
        )}
      </div>
    </>
  )
}

function describeDay(date: string, today: string, blocks: Block[]) {
  return [
    longDate(date),
    date === today && 'today',
    blocks.length > 0 && `${durationLabel(plannedMinutes(blocks))} planned`,
  ]
    .filter(Boolean)
    .join(', ')
}

const PlannedTime = ({ blocks }: { blocks: Block[] }) => (
  <span aria-hidden className="h-4 text-xs whitespace-nowrap tabular-nums">
    {blocks.length > 0 && shortHours(plannedMinutes(blocks))}
  </span>
)

function NothingPlanned({ date, isPast }: { date: string; isPast: boolean }) {
  const { studyDays } = useUser().preferences
  const { addBlock } = useBlockSheet()
  const weekday = weekdayOf(date)
  const title =
    !isPast && studyDays.includes(weekday)
      ? `Nothing planned yet, and ${weekdayName(weekday)} is one of your study days.`
      : 'Nothing planned.'
  return (
    <EmptyState title={title}>
      {!isPast && (
        <p className="max-w-prose text-muted-foreground">
          Set time aside for classes, study, exercise or a break, then tick each block off as the
          day goes on.
        </p>
      )}
      <Button
        variant={isPast ? 'outline' : 'primary'}
        className="mt-1"
        onClick={() => addBlock({ date })}
      >
        <PlusIcon aria-hidden weight="bold" />
        Add a time block
      </Button>
    </EmptyState>
  )
}
