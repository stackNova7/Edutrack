import { Link } from 'react-router'
import { LoadError } from '@/components/ui/status'
import { goalsUnderWay, progressLabel, timeLabel } from '@/features/goals/goal-periods'
import { ProgressBar } from '@/features/goals/goal-progress'
import { useGoals, useUser } from '@/lib/queries'
import { useClock } from '@/lib/use-clock'

const GOALS_SHOWN = 3

/** The goals under way, ending soonest first. Only for people who set some. */
export function GoalsNow() {
  const { timeZone } = useUser()
  const { today } = useClock(timeZone)
  const goals = useGoals()
  const underWay = goalsUnderWay(goals.data ?? [])
  const shown = underWay.slice(0, GOALS_SHOWN)

  if (goals.isPending || (goals.data && underWay.length === 0)) return null
  return (
    <section aria-labelledby="goals-heading">
      <h2 id="goals-heading" className="text-xl">
        Goals under way
      </h2>
      {!goals.data ? (
        <LoadError
          className="px-0"
          title="Your goals didn’t load"
          error={goals.error}
          onRetry={() => void goals.refetch()}
        />
      ) : (
        <>
          <ul className="mt-3 grid gap-4">
            {shown.map((goal) => (
              <li key={goal.id}>
                <p className="leading-snug break-words">{goal.title}</p>
                <ProgressBar goal={goal} className="mt-2" />
                <p className="mt-1.5 text-sm text-muted-foreground tabular-nums">
                  {progressLabel(goal)}, {timeLabel(goal, today).toLowerCase()}
                </p>
              </li>
            ))}
          </ul>
          <Link to="/goals" className="text-link mt-1 inline-block py-2.5">
            {underWay.length > shown.length
              ? `${underWay.length - shown.length} more in Goals`
              : 'Open Goals'}
          </Link>
        </>
      )}
    </section>
  )
}
