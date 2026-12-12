import type { Prisma } from '../../generated/prisma/client.js'
import { moveDateOnlyDue } from '../../lib/time-zones.js'

/** Ids grouped by their new due moment, so each distinct day needs only one update. */
function groupByNewDue(rows: { id: string; dueAt: Date | null }[], from: string, to: string) {
  const groups = new Map<number, string[]>()
  for (const { id, dueAt } of rows) {
    if (dueAt === null) continue
    const moved = moveDateOnlyDue(dueAt, from, to).getTime()
    groups.set(moved, [...(groups.get(moved) ?? []), id])
  }
  return [...groups].map(([moved, ids]) => ({ dueAt: new Date(moved), ids }))
}

/**
 * Keeps date-only due dates on the same calendar day when someone changes time zone.
 * Anything due at a set time keeps its exact moment, like a submission deadline would.
 */
export async function moveDateOnlyDueDates(
  tx: Prisma.TransactionClient,
  userId: string,
  from: string,
  to: string,
): Promise<void> {
  if (from === to) return
  const where = { userId, dueHasTime: false, dueAt: { not: null } }
  const select = { id: true, dueAt: true }

  const tasks = await tx.task.findMany({ where, select })
  for (const { dueAt, ids } of groupByNewDue(tasks, from, to)) {
    await tx.task.updateMany({ where: { id: { in: ids } }, data: { dueAt } })
  }
  const items = await tx.academicItem.findMany({ where, select })
  for (const { dueAt, ids } of groupByNewDue(items, from, to)) {
    await tx.academicItem.updateMany({ where: { id: { in: ids } }, data: { dueAt } })
  }
}
