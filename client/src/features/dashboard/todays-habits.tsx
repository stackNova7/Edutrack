import { cn } from 'cn'
import { useId } from 'react'
import { Link } from 'react-router'
import { TickBox } from '@/components/tick-box'
import { LoadError } from '@/components/ui/status'
import { habitsForToday, todaySummary, weekLabel } from '@/features/habits/habit-days'
import { useCheckIn } from '@/features/habits/use-check-in'
import { weekOf } from '@/lib/dates'
import { useHabits, useUser } from '@/lib/queries'
import type { Habit } from '@/lib/types'
import { useClock } from '@/lib/use-clock'

const HABITS_SHOWN = 5

/** The habits there are to do today. Only for people who keep some. */
export function TodaysHabits() {
  const { timeZone, preferences } = useUser()
  const { today } = useClock(timeZone)
  const week = weekOf(today, preferences.weekStartsOn)
  const habits = useHabits(week[0] ?? today, week[6] ?? today)
  const forToday = habitsForToday(habits.data ?? [], week, today)
  const shown = forToday.slice(0, HABITS_SHOWN)

  if (habits.isPending || (habits.data && forToday.length === 0)) return null
  return (
    <section aria-labelledby="habits-heading">
      <h2 id="habits-heading" className="text-xl">
        Today’s habits
      </h2>
      {!habits.data ? (
        <LoadError
          className="px-0"
          title="Today’s habits didn’t load"
          error={habits.error}
          onRetry={() => void habits.refetch()}
        />
      ) : (
        <>
          <p className="mt-1 text-muted-foreground tabular-nums empty:hidden">
            {todaySummary(forToday, today)}
          </p>
          <ul className="mt-2">
            {shown.map((habit) => (
              <HabitLine key={habit.id} habit={habit} week={week} today={today} />
            ))}
          </ul>
          <Link to="/habits" className="text-link inline-block py-2.5">
            {forToday.length > shown.length
              ? `${forToday.length - shown.length} more in Habits`
              : 'Open Habits'}
          </Link>
        </>
      )}
    </section>
  )
}

function HabitLine({ habit, week, today }: { habit: Habit; week: string[]; today: string }) {
  const id = useId()
  const { isChecked, toggle } = useCheckIn(habit, today)
  const details = [
    habit.target,
    habit.timesPerWeek !== null && weekLabel(habit, week, true),
  ].filter(Boolean)
  return (
    <li className="-mx-2.5 flex items-start rounded-md transition-colors duration-150 hover:bg-foreground/7">
      <TickBox
        id={id}
        label={`Mark “${habit.name}” as done today`}
        checked={isChecked}
        onChange={toggle}
      />
      <label htmlFor={id} className="min-w-0 flex-1 py-2.5 pr-2.5">
        <span
          className={cn(
            'block leading-snug break-words',
            isChecked && 'text-muted-foreground line-through',
          )}
        >
          {habit.name}
        </span>
        {details.length > 0 && (
          <span className="mt-0.5 block text-sm text-muted-foreground tabular-nums">
            {details.join(', ')}
          </span>
        )}
      </label>
    </li>
  )
}
