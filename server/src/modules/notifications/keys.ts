import { dueInstant } from '../../lib/time-zones.js'
import { dueView } from '../../utils/due.js'
import { toTime } from '../schedule/block.view.js'

// A reminder's key says exactly what it is about. The worker uses it to never repeat one, and
// the API to leave out those that no longer hold, such as after a due date moved.

interface Work {
  id: string
  dueAt: Date | null
  dueHasTime: boolean
}

/** Uses the date alone for work due on a day, so changing time zone doesn't make a new one. */
export function workKey(kind: 'due' | 'late', work: Work, zone: string): string {
  const due = dueView(work, zone)
  return `${kind}:${work.id}:${due && (due.time === null ? due.date : due.at.toISOString())}`
}

export const summaryKey = (date: string) => `summary:${date}`

interface BlockTime {
  id: string
  startMinute: number
}

export const blockKey = (block: BlockTime, date: string) =>
  `block:${block.id}:${date}:${block.startMinute}`

/** The moment a block starts on one of its days. */
export const blockStart = (
  { startMinute }: Pick<BlockTime, 'startMinute'>,
  date: string,
  zone: string,
) => dueInstant({ date, time: toTime(startMinute) }, zone)
