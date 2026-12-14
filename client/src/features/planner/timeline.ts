import { durationLabel, toMinutes, toTime } from '@/lib/dates'
import type { Block, CategoryRef } from '@/lib/types'

// What a day's plan looks like as rows, and how much of it got done.

const MIDNIGHT = 24 * 60
/** Shorter gaps are just the walk to the next class. */
const SHORTEST_GAP = 15

const startOf = (block: Block) => toMinutes(block.start)
const endOf = (block: Block) => startOf(block) + block.minutes

export type TimelineRow =
  | { kind: 'block'; block: Block; isNow: boolean; overlaps: string | undefined }
  | { kind: 'free'; start: string; end: string; minutes: number }
  | { kind: 'now'; time: string }
  /** The time after the last block. */
  | { kind: 'rest'; start: string }

/**
 * A day from its first block to its last, with the free time between them. `now` is only given
 * for today, and gets a row of its own unless a block is going on.
 */
export function timelineOf(blocks: Block[], now?: string): TimelineRow[] {
  const rows: TimelineRow[] = []
  const moment = now === undefined ? undefined : toMinutes(now)
  let isNowShown = moment === undefined
  const showNow = (before: number) => {
    if (isNowShown || moment === undefined || moment >= before) return
    rows.push({ kind: 'now', time: toTime(moment) })
    isNowShown = true
  }

  let busyUntil: number | undefined
  let longest: Block | undefined
  for (const block of blocks) {
    const start = startOf(block)
    const end = endOf(block)
    if (busyUntil !== undefined && start - busyUntil >= SHORTEST_GAP) {
      showNow(busyUntil)
      rows.push({
        kind: 'free',
        start: toTime(busyUntil),
        end: toTime(start),
        minutes: start - busyUntil,
      })
    }
    showNow(start)
    const isNow = moment !== undefined && moment >= start && moment < end
    if (isNow) isNowShown = true
    const isOverlapping = busyUntil !== undefined && start < busyUntil
    rows.push({ kind: 'block', block, isNow, overlaps: isOverlapping ? longest?.title : undefined })
    if (busyUntil === undefined || end > busyUntil) {
      busyUntil = end
      longest = block
    }
  }
  if (busyUntil === undefined) return []
  showNow(busyUntil)
  if (busyUntil < MIDNIGHT) rows.push({ kind: 'rest', start: toTime(busyUntil) })
  showNow(Infinity)
  return rows
}

const QUARTER = 15

/** The next quarter of an hour, for something that starts about now. */
export const soon = (now: string) =>
  toTime(Math.min(Math.ceil(toMinutes(now) / QUARTER) * QUARTER, MIDNIGHT - QUARTER))

/** The first free hour of a day from some time on, or less when the next block comes sooner. */
export function suggestTime(blocks: Block[], from = '09:00') {
  let start = toMinutes(from)
  let end = MIDNIGHT
  for (const block of [...blocks].sort((a, b) => startOf(a) - startOf(b))) {
    if (endOf(block) <= start) continue
    if (startOf(block) - start >= SHORTEST_GAP) {
      end = startOf(block)
      break
    }
    start = endOf(block)
  }
  // Nothing is left of the day, so it starts with the last hour.
  if (start >= MIDNIGHT) start = MIDNIGHT - 60
  return { start: toTime(start), end: toTime(Math.min(start + 60, end)) }
}

export interface Balance {
  planned: number
  done: number
}

export const plannedMinutes = (blocks: Block[]) =>
  blocks.reduce((total, block) => total + block.minutes, 0)

const balance = (blocks: Block[]): Balance => ({
  planned: plannedMinutes(blocks),
  done: plannedMinutes(blocks.filter((block) => block.isCompleted)),
})

/** The planned and the finished time of a day, together and by category, the biggest first. */
export function dayBalance(blocks: Block[]) {
  const categories = new Map<string | undefined, CategoryRef | null>()
  for (const { category } of blocks) categories.set(category?.id, category)
  const parts = [...categories.values()]
    .map((category) => ({
      category,
      ...balance(blocks.filter((block) => block.category?.id === category?.id)),
    }))
    .sort((a, b) => b.planned - a.planned)
  return { ...balance(blocks), parts }
}

/** One line for the top of the planner. */
export function daySummary(blocks: Block[]) {
  const { planned, done } = balance(blocks)
  if (planned === 0) return 'Nothing planned.'
  if (done === 0) return `${durationLabel(planned)} planned`
  if (done === planned) return `All ${durationLabel(planned)} done`
  return `${durationLabel(done)} done of ${durationLabel(planned)} planned`
}

/** "3.5 h", short enough for a day's tab on a phone. */
export const shortHours = (minutes: number) =>
  minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 6) / 10} h`

/** Today's blocks that are going on or still to come, leaving out what is done already. */
export const blocksAhead = (blocks: Block[], now: string) =>
  blocks.filter((block) => endOf(block) > toMinutes(now) && !block.isCompleted)
