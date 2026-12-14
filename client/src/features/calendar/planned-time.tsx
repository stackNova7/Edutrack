import { ClockIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { Link } from 'react-router'
import { TickRow } from '@/components/tick-row'
import { BlockDetails } from '@/features/planner/block-details'
import { useBlockSheet } from '@/features/planner/block-sheet-context'
import { plannerAddress } from '@/features/planner/planner-address'
import { useBlockTick } from '@/features/planner/use-block-tick'
import { formatTime, longDate } from '@/lib/dates'
import type { Block } from '@/lib/types'

/** A time block inside a day's column, drawn as an outline: it's planned, not due. */
export function BlockButton({ block }: { block: Block }) {
  const { editBlock } = useBlockSheet()
  return (
    <button
      type="button"
      onClick={() => editBlock(block)}
      className={cn(
        'flex w-full items-start gap-1 rounded-sm border px-1.5 py-2 text-left text-sm transition-colors duration-150 hover:bg-foreground/7',
        block.isCompleted && 'text-muted-foreground',
      )}
    >
      <span className="flex h-5 items-center">
        <ClockIcon aria-hidden className="size-4 shrink-0" />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'line-clamp-3 leading-5 break-words hyphens-auto',
            block.isCompleted && 'line-through',
          )}
        >
          {block.title}
        </span>
        <span className="mt-0.5 block leading-5 text-muted-foreground">
          {formatTime(block.start)}
        </span>
        <span className="sr-only">, time block{block.isCompleted && ', done'}</span>
      </span>
    </button>
  )
}

interface PlannedTimeProps {
  date: string
  today: string
  blocks: Block[]
}

/** A day's time blocks, under what's due on it. */
export function PlannedTime({ date, today, blocks }: PlannedTimeProps) {
  if (blocks.length === 0) return null
  return (
    <div className="border-t">
      <div className="flex items-center justify-between gap-3 pr-5 pl-5">
        <h3 className="font-medium">Time blocks</h3>
        <Link to={plannerAddress(date, today)} className="text-link py-2.5">
          Open in Planner
          <span className="sr-only">: {longDate(date)}</span>
        </Link>
      </div>
      <ul className="divide-y">
        {blocks.map((block) => (
          <BlockRow key={block.id} block={block} />
        ))}
      </ul>
    </div>
  )
}

function BlockRow({ block }: { block: Block }) {
  const { editBlock } = useBlockSheet()
  const { tick, isDone } = useBlockTick(block)
  return (
    <TickRow title={block.title} tick={tick} isDone={isDone} onOpen={() => editBlock(block)}>
      <BlockDetails block={block} />
    </TickRow>
  )
}
