import { cn } from 'cn'
import type { Goal } from '@/lib/types'
import { progressLabel } from './goal-periods'

/** How far a goal has got, as a bar. One that ended is drawn in grey, without judging it. */
export function ProgressBar({ goal, className }: { goal: Goal; className?: string }) {
  const { percent } = goal.progress
  return (
    <div
      role="progressbar"
      aria-label={`${goal.title}: ${progressLabel(goal)}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cn('h-2 overflow-hidden rounded-full bg-foreground/10', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none',
          goal.status === 'ended' ? 'bg-muted-foreground' : 'bg-primary',
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}
