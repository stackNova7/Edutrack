import type { Prisma } from '../../generated/prisma/client.js'
import { localDue } from '../../lib/time-zones.js'

export const entrySelect = {
  id: true,
  label: true,
  startedAt: true,
  endedAt: true,
  task: { select: { id: true, title: true, status: true } },
} satisfies Prisma.TimeEntrySelect

export type EntryRow = Prisma.TimeEntryGetPayload<{ select: typeof entrySelect }>

export const secondsOf = ({ startedAt, endedAt }: Pick<EntryRow, 'startedAt' | 'endedAt'>) =>
  endedAt ? Math.round((endedAt.getTime() - startedAt.getTime()) / 1000) : null

/**
 * A record as the API sends it: the exact moments, and how they read in the person's zone.
 * A running timer has no end and no length yet; the client counts it from `startedAt`.
 */
export function entryView(entry: EntryRow, zone: string) {
  const start = localDue(entry.startedAt, true, zone)
  return {
    id: entry.id,
    label: entry.label,
    task: entry.task,
    startedAt: entry.startedAt,
    endedAt: entry.endedAt,
    date: start.date,
    start: start.time,
    end: entry.endedAt ? localDue(entry.endedAt, true, zone).time : null,
    seconds: secondsOf(entry),
  }
}
