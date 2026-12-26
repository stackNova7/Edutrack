import type { Prisma } from '../../generated/prisma/client.js'
import { fromDate, localDate } from '../../lib/time-zones.js'
import { dueView } from '../../utils/due.js'
import { isOpen } from '../academics/academic-status.js'
import { blockSelect, toBlockView } from '../schedule/block.view.js'
import { occurrences, patternOf } from '../schedule/occurrences.js'
import { blockKey, blockStart, summaryKey, workKey } from './keys.js'

const workSelect = { id: true, title: true, dueAt: true, dueHasTime: true } as const

export const notificationSelect = {
  id: true,
  kind: true,
  key: true,
  scheduledAt: true,
  readAt: true,
  date: true,
  dueCount: true,
  lateCount: true,
  task: { select: { ...workSelect, status: true, archivedAt: true } },
  academicItem: { select: { ...workSelect, status: true, type: true } },
  block: { select: { ...blockSelect, days: { select: { date: true, state: true } } } },
} satisfies Prisma.NotificationSelect

type NotificationRow = Prisma.NotificationGetPayload<{ select: typeof notificationSelect }>

/** The open task or coursework a reminder is about, or null once it's finished or put away. */
function openWorkOf({ task, academicItem }: NotificationRow) {
  if (task && task.status !== 'completed' && !task.archivedAt) {
    return { work: task, about: { kind: 'task' as const, type: null } }
  }
  if (academicItem && isOpen(academicItem.status)) {
    return { work: academicItem, about: { kind: 'academic' as const, type: academicItem.type } }
  }
  return null
}

/**
 * A reminder as the API sends it, or null when it doesn't hold any more: the work is finished or
 * due at another time, the block is over, or the summary is from another day.
 */
export function toNotificationView(row: NotificationRow, zone: string, now: Date) {
  const base = { id: row.id, at: row.scheduledAt, isRead: row.readAt !== null }

  if (row.kind === 'summary') {
    if (row.key !== summaryKey(localDate(now, zone))) return null
    return {
      ...base,
      kind: row.kind,
      dueCount: row.dueCount ?? 0,
      lateCount: row.lateCount ?? 0,
    }
  }

  if (row.kind === 'block') {
    if (!row.block || !row.date) return null
    const { days, ...block } = row.block
    const date = fromDate(row.date)
    const [day] = occurrences(patternOf(block), days, date, date)
    const length = (block.endMinute - block.startMinute) * 60_000
    const isOver = blockStart(block, date, zone).getTime() + length <= now.getTime()
    if (!day || day.isCompleted || isOver || row.key !== blockKey(block, date)) return null
    return { ...base, kind: row.kind, block: toBlockView(block, day) }
  }

  const open = openWorkOf(row)
  if (!open?.work.dueAt || row.key !== workKey(row.kind, open.work, zone)) return null
  // Once it's past due, only the reminder that says so still holds.
  if (row.kind === 'due' && open.work.dueAt <= now) return null
  const { id, title } = open.work
  return {
    ...base,
    kind: row.kind,
    work: { id, title, ...open.about, due: dueView(open.work, zone) },
  }
}
