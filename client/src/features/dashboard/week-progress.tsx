import { cn } from 'cn'
import { Link } from 'react-router'
import { dayTab, WeekStrip } from '@/components/day-tab'
import { formatDate, longDate } from '@/lib/dates'
import type { Dashboard } from '@/lib/types'

/** Answers "how much have I finished each day this week?" */
export function WeekProgress({ week, today }: { week: Dashboard['week']; today: string }) {
  const most = Math.max(...week.days.map((day) => day.completed), 1)
  return (
    <section aria-labelledby="week-heading">
      <h2 id="week-heading" className="text-xl">
        Finished this week
      </h2>
      <p className="mt-1 text-muted-foreground">
        {week.due.total === 0
          ? 'Nothing has a due date this week yet.'
          : `${week.due.completed} of ${week.due.total} due this week ${week.due.total === 1 ? 'is' : 'are'} done.`}
      </p>
      <WeekStrip className="mt-4 border-input">
        {week.days.map(({ date, completed }) => (
          <li key={date} className="grid justify-items-center gap-1">
            <span className="sr-only">
              {longDate(date)}: {completed} finished
            </span>
            {completed > 0 && (
              <>
                <span aria-hidden className="text-sm font-semibold tabular-nums">
                  {completed}
                </span>
                <span
                  aria-hidden
                  className={cn(dayTab, 'w-full border-0 bg-primary')}
                  style={{ height: `${0.75 + (completed / most) * 4}rem` }}
                />
              </>
            )}
          </li>
        ))}
      </WeekStrip>
      <ol aria-hidden className="mt-1.5 grid grid-cols-7 gap-1 text-center text-sm sm:gap-1.5">
        {week.days.map(({ date }) => (
          <li key={date} className={date === today ? 'font-semibold' : 'text-muted-foreground'}>
            {formatDate(date, { weekday: 'short' })}
          </li>
        ))}
      </ol>
      <Link to="/analytics" className="text-link mt-1 inline-block py-2.5">
        See more in Analytics
      </Link>
    </section>
  )
}
