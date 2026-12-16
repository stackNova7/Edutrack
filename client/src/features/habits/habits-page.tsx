import { CaretLeftIcon, CaretRightIcon, PlusIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { useSearchParams } from 'react-router'
import { dayTab } from '@/components/day-tab'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { Card, EmptyState, LoadError, LoadingRows } from '@/components/ui/status'
import { readDate } from '@/features/calendar/calendar-view'
import { dayNumber, formatDate, weekOf, weeksOfMonth } from '@/lib/dates'
import { useHabits, useUser } from '@/lib/queries'
import { useClock } from '@/lib/use-clock'
import { stepWeek, todaySummary, weekTitle } from './habit-days'
import { HabitMonth } from './habit-month'
import { HabitRow, weekGrid } from './habit-row'
import { useHabitSheet } from './habit-sheet-context'

/** A week of check-ins for every habit, beside the month they belong to. */
export function HabitsPage() {
  const { timeZone, preferences } = useUser()
  const { today } = useClock(timeZone)
  const [search, setSearch] = useSearchParams()
  const asked = readDate(search, today)
  const date = asked > today ? today : asked
  const week = weekOf(date, preferences.weekStartsOn)
  // The week is always part of the month beside it, so one request has both.
  const weeks = weeksOfMonth(date, preferences.weekStartsOn)
  const loaded = weeks.flat()
  const query = useHabits(loaded[0] ?? date, loaded.at(-1) ?? date)
  const habits = query.data

  /** Changes part of the address and keeps the rest. Without a value, that part goes. */
  const set = (name: 'date' | 'habit', value: string | undefined) =>
    setSearch((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(name, value)
      else next.delete(name)
      return next
    })
  const openDay = (day: string) => set('date', day === today ? undefined : day)

  return (
    <>
      <title>Habits · EduTrack</title>
      <h1 className="text-3xl md:text-4xl">Habits</h1>
      <p role="status" className="mt-1 min-h-6 text-muted-foreground tabular-nums">
        {habits && habits.length > 0 && loaded.includes(today) && todaySummary(habits, today)}
      </p>
      {habits?.length === 0 ? (
        <NoHabits />
      ) : (
        <div className="mt-4 grid items-start gap-x-8 gap-y-9 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <Card aria-labelledby="week-heading" className="overflow-clip">
            <div className="flex min-h-15 items-center gap-1 py-2 pr-2 pl-4 sm:pl-5">
              <h2 id="week-heading" className="mr-auto text-xl">
                {weekTitle(week, today)}
              </h2>
              {!week.includes(today) && (
                <Button variant="outline" size="small" onClick={() => openDay(today)}>
                  This week
                </Button>
              )}
              <IconButton label="Previous week" onClick={() => openDay(stepWeek(date, -1, today))}>
                <CaretLeftIcon aria-hidden weight="bold" />
              </IconButton>
              <IconButton
                label="Next week"
                aria-disabled={week.includes(today)}
                onClick={() => openDay(stepWeek(date, 1, today))}
              >
                <CaretRightIcon aria-hidden weight="bold" />
              </IconButton>
            </div>
            <WeekHeader week={week} today={today} />
            {query.isPending ? (
              <LoadingRows label="Loading your habits" />
            ) : !habits ? (
              <LoadError
                title="Your habits didn’t load"
                error={query.error}
                onRetry={() => void query.refetch()}
              />
            ) : (
              <ul className="divide-y">
                {habits.map((habit) => (
                  <HabitRow key={habit.id} habit={habit} week={week} today={today} />
                ))}
              </ul>
            )}
          </Card>
          {habits && (
            <HabitMonth
              habits={habits}
              shownId={search.get('habit') ?? ''}
              onShow={(id) => set('habit', id)}
              date={date}
              weeks={weeks}
              openWeek={week}
              today={today}
              onOpenDay={openDay}
            />
          )}
        </div>
      )}
    </>
  )
}

/** The days as tabs standing on the list. The tick boxes name their own day for screen readers. */
const WeekHeader = ({ week, today }: { week: string[]; today: string }) => (
  <div aria-hidden className={cn(weekGrid, 'sticky top-0 z-20 border-b bg-card')}>
    <ol className="grid grid-cols-7 items-end sm:col-start-2">
      {week.map((day) => (
        <li key={day} className="px-0.5">
          <span
            className={cn(
              dayTab,
              'grid justify-items-center pt-1 pb-1.5',
              day === today
                ? 'border-transparent bg-primary text-primary-foreground'
                : 'border-transparent',
            )}
          >
            <span className={cn('text-xs', day !== today && 'text-muted-foreground')}>
              {formatDate(day, { weekday: 'short' })}
            </span>
            <span className="font-semibold tabular-nums">{dayNumber(day)}</span>
          </span>
        </li>
      ))}
    </ol>
  </div>
)

function NoHabits() {
  const { addHabit } = useHabitSheet()
  return (
    <Card className="mt-4">
      <EmptyState title="No habits yet.">
        <p className="max-w-prose text-muted-foreground">
          Add something you want to do regularly, such as reading, revising or going to the gym.
          Tick it off on the days you do it, and your weeks and months fill in from there.
        </p>
        <Button className="mt-1" onClick={() => addHabit()}>
          <PlusIcon aria-hidden weight="bold" />
          Add a habit
        </Button>
      </EmptyState>
    </Card>
  )
}
