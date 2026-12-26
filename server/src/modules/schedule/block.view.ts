import type { Prisma } from '../../generated/prisma/client.js'
import { fromDate } from '../../lib/time-zones.js'
import { isRepeating } from './occurrences.js'

export const blockSelect = {
  id: true,
  title: true,
  startMinute: true,
  endMinute: true,
  startsOn: true,
  endsOn: true,
  repeatsOn: true,
  category: { select: { id: true, name: true, color: true } },
  task: { select: { id: true, title: true, status: true } },
} satisfies Prisma.ScheduleBlockSelect

type BlockRow = Prisma.ScheduleBlockGetPayload<{ select: typeof blockSelect }>

export function toMinute(time: string): number {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  return hour * 60 + minute
}

/** 1440 reads as 00:00, the midnight that ends the day. */
export function toTime(minute: number): string {
  const part = (value: number) => String(value).padStart(2, '0')
  return `${part(Math.floor(minute / 60) % 24)}:${part(minute % 60)}`
}

/** A block on one of its days, as the API sends it. */
export function toBlockView(block: BlockRow, day: { date: string; isCompleted: boolean }) {
  return {
    id: block.id,
    date: day.date,
    title: block.title,
    start: toTime(block.startMinute),
    end: toTime(block.endMinute),
    minutes: block.endMinute - block.startMinute,
    isCompleted: day.isCompleted,
    category: block.category,
    task: block.task,
    repeat: isRepeating(block)
      ? { days: block.repeatsOn, until: block.endsOn && fromDate(block.endsOn) }
      : null,
  }
}
