import { cn } from 'cn'
import { Link } from 'react-router'
import { TickBox } from '@/components/tick-box'
import { LoadError } from '@/components/ui/status'
import { useBlockSheet } from '@/features/planner/block-sheet-context'
import { blocksAhead, daySummary } from '@/features/planner/timeline'
import { useBlockTick } from '@/features/planner/use-block-tick'
import { timeRange } from '@/lib/dates'
import { useSchedule, useUser } from '@/lib/queries'
import type { Block } from '@/lib/types'
import { useClock } from '@/lib/use-clock'

const BLOCKS_SHOWN = 4

/** What's on now and next today. The planner has the whole day. */
export function TodaysPlan() {
  const { today, time } = useClock(useUser().timeZone)
  const schedule = useSchedule(today, today)
  const blocks = schedule.data ?? []
  const ahead = blocksAhead(blocks, time)
  const shown = ahead.slice(0, BLOCKS_SHOWN)

  // It's above other things, so it only takes its place once there is something to show.
  if (schedule.isPending) return null
  return (
    <section aria-labelledby="plan-heading">
      <h2 id="plan-heading" className="text-xl">
        Today’s plan
      </h2>
      {!schedule.data ? (
        <LoadError
          className="px-0"
          title="Today’s plan didn’t load"
          error={schedule.error}
          onRetry={() => void schedule.refetch()}
        />
      ) : (
        <>
          <p className="mt-1 text-muted-foreground tabular-nums">{daySummary(blocks)}</p>
          {shown.length > 0 && (
            <ul className="mt-2">
              {shown.map((block) => (
                <PlanLine key={block.id} block={block} isNow={block.start <= time} />
              ))}
            </ul>
          )}
          <Link to="/planner" className="text-link inline-block py-2.5">
            {blocks.length === 0
              ? 'Plan your day'
              : ahead.length > shown.length
                ? `${ahead.length - shown.length} more in Planner`
                : 'Open Planner'}
          </Link>
        </>
      )}
    </section>
  )
}

function PlanLine({ block, isNow }: { block: Block; isNow: boolean }) {
  const { editBlock } = useBlockSheet()
  const { tick, isDone } = useBlockTick(block)
  return (
    <li className="relative -mx-2.5 flex items-start rounded-md transition-colors duration-150 hover:bg-foreground/7">
      <TickBox label={tick.label} checked={isDone} onChange={tick.onTick} />
      <div className="min-w-0 flex-1 py-2.5 pr-2.5">
        <button
          type="button"
          onClick={() => editBlock(block)}
          className={cn(
            'block w-full text-left leading-snug break-words after:absolute after:inset-0',
            isDone && 'text-muted-foreground line-through',
          )}
        >
          {block.title}
        </button>
        <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
          {isNow && <span className="font-semibold text-primary-ink">Now, </span>}
          {timeRange(block.start, block.end)}
        </p>
      </div>
    </li>
  )
}
