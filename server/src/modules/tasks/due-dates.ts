import type { Prisma } from '../../generated/prisma/client.js'
import { dueInstant, moveDateOnlyDue } from '../../lib/time-zones.js'
import type { DueInput } from './tasks.schemas.js'

/** Database fields for a due date sent by a client: undefined leaves it, null clears it. */
export function dueFields(due: DueInput | null | undefined, zone: string) {
  if (due === undefined) return {}
  if (due === null) return { dueAt: null, dueHasTime: false }
  const time = due.time ?? null
  return { dueAt: dueInstant({ date: due.date, time }, zone), dueHasTime: time !== null }
}

/**
 * Keeps date-only due dates on the same calendar day when someone changes time zone.
 * Tasks due at a set time keep their exact moment, like a submission deadline would.
 */
export async function moveDateOnlyDueDates(
  tx: Prisma.TransactionClient,
  userId: string,
  from: string,
  to: string,
): Promise<void> {
  if (from === to) return

  const tasks = await tx.task.findMany({
    where: { userId, dueHasTime: false, dueAt: { not: null } },
    select: { id: true, dueAt: true },
  })

  // One update per distinct new due moment rather than one per task.
  const idsByNewDue = new Map<number, string[]>()
  for (const { id, dueAt } of tasks) {
    if (dueAt === null) continue
    const moved = moveDateOnlyDue(dueAt, from, to).getTime()
    idsByNewDue.set(moved, [...(idsByNewDue.get(moved) ?? []), id])
  }
  for (const [moved, ids] of idsByNewDue) {
    await tx.task.updateMany({ where: { id: { in: ids } }, data: { dueAt: new Date(moved) } })
  }
}
