import { CaretRightIcon, PlusIcon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api'
import { useUpdateGoal } from '@/lib/queries'
import type { Goal } from '@/lib/types'
import { amount, nextMilestone, progressLabel, timeLabel } from './goal-periods'
import { ProgressBar } from './goal-progress'
import { useGoalSheet } from './goal-sheet-context'

/** One goal: what it is, how far it has got, and one step forward where that's a number. */
export function GoalRow({ goal, today }: { goal: Goal; today: string }) {
  const { editGoal } = useGoalSheet()
  const updateGoal = useUpdateGoal()
  const next = nextMilestone(goal)
  const { measure } = goal
  const canStep = measure.kind === 'number' && goal.status !== 'reached' && goal.status !== 'ended'

  const step = () => {
    if (measure.kind !== 'number') return
    updateGoal.mutate(
      { id: goal.id, current: measure.current + 1 },
      {
        onError: (error) =>
          toast.error(`“${goal.title}” wasn’t changed`, { description: errorMessage(error) }),
      },
    )
  }

  return (
    <li className="relative flex items-center gap-3 py-3.5 pr-3 pl-4 transition-colors duration-150 hover:bg-secondary/60 sm:pl-5">
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => editGoal(goal)}
          // The button's hit area covers the whole row; the step button sits above it.
          className="block w-full text-left font-medium break-words after:absolute after:inset-0"
        >
          {goal.title}
        </button>
        <ProgressBar goal={goal} className="mt-2.5" />
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground tabular-nums">
          <li>{progressLabel(goal)}</li>
          <li>{timeLabel(goal, today)}</li>
          {next && goal.status !== 'ended' && <li className="break-words">Next: {next.title}</li>}
        </ul>
      </div>
      {canStep && (
        <Button
          variant="outline"
          size="small"
          className="relative z-10"
          aria-disabled={updateGoal.isPending}
          onClick={step}
        >
          <PlusIcon aria-hidden weight="bold" />1
          <span className="sr-only">
            {' '}
            to “{goal.title}”, now {amount(measure.current)}
          </span>
        </Button>
      )}
      <CaretRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </li>
  )
}
