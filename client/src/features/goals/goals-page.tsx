import { PlusIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Card, EmptyState, LoadError, LoadingRows } from '@/components/ui/status'
import { useGoals, useUser } from '@/lib/queries'
import { useClock } from '@/lib/use-clock'
import { bandsOf, nowSummary, type PeriodGroup } from './goal-periods'
import { GoalRow } from './goal-row'
import { useGoalSheet } from './goal-sheet-context'

/** Goals by month and semester: the ones for now first, then what's coming, then what's over. */
export function GoalsPage() {
  const { timeZone } = useUser()
  const { today } = useClock(timeZone)
  const query = useGoals()
  const bands = query.data && bandsOf(query.data, today)

  return (
    <>
      <title>Goals · EduTrack</title>
      <h1 className="text-3xl md:text-4xl">Goals</h1>
      <p role="status" className="mt-1 min-h-6 text-muted-foreground tabular-nums">
        {bands && nowSummary(bands)}
      </p>
      {query.isPending ? (
        <Card className="mt-4">
          <LoadingRows label="Loading your goals" rows={3} />
        </Card>
      ) : !bands ? (
        <Card className="mt-4">
          <LoadError
            title="Your goals didn’t load"
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        </Card>
      ) : query.data.length === 0 ? (
        <NoGoals />
      ) : (
        <div className="mt-4 grid max-w-3xl gap-9">
          {bands.now.length === 0 && <NothingNow />}
          <Band title="Now" groups={bands.now} today={today} />
          <Band title="Coming up" groups={bands.later} today={today} />
          <Band title="Earlier" groups={bands.earlier} today={today} />
        </div>
      )}
    </>
  )
}

function Band({ title, groups, today }: { title: string; groups: PeriodGroup[]; today: string }) {
  if (groups.length === 0) return null
  const id = `band-${title.toLowerCase().replace(' ', '-')}`
  return (
    <section aria-labelledby={id} className="grid gap-4">
      <h2 id={id} className="text-xl">
        {title}
      </h2>
      {groups.map((group) => (
        <Card key={group.key} aria-labelledby={`${group.key}-heading`} className="overflow-clip">
          <div className="flex flex-wrap items-baseline gap-x-3 border-b px-4 py-3.5 sm:px-5">
            <h3 id={`${group.key}-heading`} className="font-semibold">
              {group.name}
            </h3>
            <p className="text-sm text-muted-foreground">{group.dates}</p>
          </div>
          <ul className="divide-y">
            {group.goals.map((goal) => (
              <GoalRow key={goal.id} goal={goal} today={today} />
            ))}
          </ul>
        </Card>
      ))}
    </section>
  )
}

function NothingNow() {
  const { addGoal } = useGoalSheet()
  return (
    <Card>
      <EmptyState title="Nothing set for now.">
        <p className="max-w-prose text-muted-foreground">
          Your goals below are for other months or semesters.
        </p>
        <Button className="mt-1" onClick={() => addGoal()}>
          <PlusIcon aria-hidden weight="bold" />
          Add a goal
        </Button>
      </EmptyState>
    </Card>
  )
}

function NoGoals() {
  const { addGoal } = useGoalSheet()
  return (
    <Card className="mt-4">
      <EmptyState title="No goals yet.">
        <p className="max-w-prose text-muted-foreground">
          Set something to reach this month or this semester, such as finishing a project or reading
          twelve books. Break it into milestones, or count up to a number, and the bar fills in as
          you go.
        </p>
        <Button className="mt-1" onClick={() => addGoal()}>
          <PlusIcon aria-hidden weight="bold" />
          Add a goal
        </Button>
      </EmptyState>
    </Card>
  )
}
