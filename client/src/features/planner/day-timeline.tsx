import { PlusIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { TickBox } from '@/components/tick-box'
import { Button } from '@/components/ui/button'
import { durationLabel, formatTime, timeRange } from '@/lib/dates'
import type { Block } from '@/lib/types'
import { BlockDetails } from './block-details'
import { useBlockSheet } from './block-sheet-context'
import { soon, suggestTime, timelineOf } from './timeline'
import { useBlockTick } from './use-block-tick'

const row = 'grid grid-cols-[4.75rem_1fr]'

interface DayTimelineProps {
  date: string
  blocks: Block[]
  /** The time right now, when the day is today. */
  now: string | undefined
}

/**
 * A day from its first block to its last. Longer blocks are taller, but free time is one row
 * however long it lasts: an hour grid would be mostly empty, and cramped where it isn't.
 */
export function DayTimeline({ date, blocks, now }: DayTimelineProps) {
  const { addBlock } = useBlockSheet()
  /** Free time that has begun already is planned from now on. */
  const planFrom = (start: string, end = '24:00') => {
    const isUnderWay = now !== undefined && now > start && now < end
    addBlock({ date, time: suggestTime(blocks, isUnderWay ? soon(now) : start) })
  }

  return (
    <ol className="px-3 pt-1 pb-4 sm:px-5">
      {timelineOf(blocks, now).map((item) => {
        switch (item.kind) {
          case 'block':
            return (
              <li key={item.block.id} className={cn(row, 'py-1')}>
                <StartTime time={item.block.start} isStrong />
                <BlockCard {...item} />
              </li>
            )
          case 'now':
            return <NowLine key="now" time={item.time} />
          case 'free':
            return (
              <FreeTime
                key={`free-${item.start}`}
                start={item.start}
                label={`${durationLabel(item.minutes)} free`}
                planLabel={`Plan ${timeRange(item.start, item.end)}`}
                onPlan={() => planFrom(item.start, item.end)}
              />
            )
          case 'rest':
            return (
              <FreeTime
                key="rest"
                start={item.start}
                label="Nothing after this"
                planLabel={`Plan time after ${formatTime(item.start)}`}
                onPlan={() => planFrom(item.start)}
              />
            )
        }
      })}
    </ol>
  )
}

const StartTime = ({ time, isStrong = false }: { time: string; isStrong?: boolean }) => (
  <span
    className={cn(
      'pt-3 text-sm leading-6 tabular-nums',
      isStrong ? 'font-medium' : 'text-muted-foreground',
    )}
  >
    {formatTime(time)}
  </span>
)

/** From a comfortable row to a third of a phone's screen; in between, an hour is 4.5rem. */
const heightOf = (minutes: number) => `${Math.min(Math.max(minutes * 0.075, 4.25), 15)}rem`

interface BlockCardProps {
  block: Block
  isNow: boolean
  overlaps: string | undefined
}

function BlockCard({ block, isNow, overlaps }: BlockCardProps) {
  const { editBlock } = useBlockSheet()
  const { tick, isDone } = useBlockTick(block)
  const isCurrent = isNow && !isDone
  return (
    <div
      style={{ minHeight: heightOf(block.minutes) }}
      className={cn(
        'relative flex min-w-0 items-start gap-0.5 rounded-md border py-0.5 pr-3 pl-1 transition-colors duration-150',
        isDone && 'hover:bg-secondary/60',
        isCurrent && 'border-transparent bg-primary-soft',
        !isDone && !isCurrent && 'bg-secondary hover:bg-foreground/10',
      )}
    >
      <TickBox label={tick.label} checked={isDone} onChange={tick.onTick} />
      <div className="min-w-0 flex-1 py-2.5">
        <button
          type="button"
          onClick={() => editBlock(block)}
          // The button's hit area covers the whole block; the tick box sits above it.
          className={cn(
            'block w-full text-left leading-6 font-medium break-words after:absolute after:inset-0 after:rounded-md',
            isDone && 'text-muted-foreground line-through',
          )}
        >
          {block.title}
        </button>
        <ul className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm text-muted-foreground">
          {isNow && <li className="font-semibold text-primary-ink">Now</li>}
          <BlockDetails block={block} />
          {overlaps !== undefined && <li>At the same time as {overlaps}</li>}
        </ul>
      </div>
    </div>
  )
}

interface FreeTimeProps {
  start: string
  label: string
  planLabel: string
  onPlan: () => void
}

const FreeTime = ({ start, label, planLabel, onPlan }: FreeTimeProps) => (
  <li className={row}>
    <StartTime time={start} />
    <div className="flex items-center justify-between gap-2 py-0.5 pl-3">
      <span className="text-muted-foreground">{label}</span>
      <Button variant="ghost" size="small" aria-label={planLabel} onClick={onPlan}>
        <PlusIcon aria-hidden weight="bold" />
        Plan
      </Button>
    </div>
  </li>
)

const NowLine = ({ time }: { time: string }) => (
  <li
    className={cn(row, 'items-center py-1.5 text-sm font-semibold text-primary-ink tabular-nums')}
  >
    <span>
      <span className="sr-only">Now, </span>
      {formatTime(time)}
    </span>
    <span aria-hidden className="h-0.5 rounded-full bg-primary" />
  </li>
)
