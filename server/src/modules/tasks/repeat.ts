import type { Prisma, RepeatUnit, Weekday } from '../../generated/prisma/client.js'
import {
  addDays,
  dueInstant,
  fromDate,
  localDate,
  localDue,
  toDate,
  weekdayOf,
} from '../../lib/time-zones.js'
import { subtaskOrder, taskSelect } from './task.view.js'
import type { RepeatInput } from './tasks.schemas.js'

interface RepeatRow {
  repeatUnit: RepeatUnit | null
  repeatDays: Weekday[]
  repeatMonthDay: number | null
  repeatUntil: Date | null
}

/** Database fields for a repeat sent by a client: undefined leaves it, null stops it. */
export function repeatFields(repeat: RepeatInput | null | undefined) {
  if (repeat === undefined) return {}
  return {
    repeatUnit: repeat?.every ?? null,
    repeatDays: repeat?.every === 'week' ? repeat.days : [],
    repeatMonthDay: repeat?.every === 'month' ? repeat.day : null,
    repeatUntil: repeat?.until ? toDate(repeat.until) : null,
  }
}

/** A repeat as the API sends it, in the shape it accepts. */
export function repeatView(row: RepeatRow) {
  const until = row.repeatUntil && fromDate(row.repeatUntil)
  if (row.repeatUnit === 'week') return { every: 'week' as const, days: row.repeatDays, until }
  if (row.repeatUnit === 'month' && row.repeatMonthDay !== null) {
    return { every: 'month' as const, day: row.repeatMonthDay, until }
  }
  return null
}

/** The day of a month, or its last day when the month is shorter. */
function dayOfMonth(year: number, month: number, day: number) {
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return fromDate(new Date(Date.UTC(year, month, Math.min(day, last))))
}

/** The first date after `date` that the repeat falls on, whatever its last day is. */
export function dateAfter(repeat: RepeatInput, date: string): string {
  if (repeat.every === 'week') {
    let next = addDays(date, 1)
    while (!repeat.days.includes(weekdayOf(next))) next = addDays(next, 1)
    return next
  }
  const [year = 0, month = 1] = date.split('-').map(Number)
  const thisMonth = dayOfMonth(year, month - 1, repeat.day)
  return thisMonth > date ? thisMonth : dayOfMonth(year, month, repeat.day)
}

/**
 * Adds the task that follows a finished one, on the first date of the repeat that isn't over
 * yet, so dates missed while the old one was open don't pile up. Nothing is added after the
 * last day, for an archived task, or when the finished task was already followed.
 */
export async function addNextTask(
  tx: Prisma.TransactionClient,
  id: string,
  zone: string,
  now: Date,
) {
  const task = await tx.task.findUniqueOrThrow({
    where: { id },
    include: { subtasks: { orderBy: subtaskOrder }, repeatedAs: { select: { id: true } } },
  })
  const repeat = repeatView(task)
  if (!repeat || !task.dueAt || task.archivedAt || task.repeatedAs) return null

  const due = localDue(task.dueAt, task.dueHasTime, zone)
  const given = task.repeatDate && fromDate(task.repeatDate)
  const yesterday = addDays(localDate(now, zone), -1)
  const latest = [due.date, given ?? due.date, yesterday].sort().at(-1) ?? due.date
  let date = dateAfter(repeat, latest)
  // Today doesn't count once the time it's due at has gone by.
  if (dueInstant({ date, time: due.time }, zone) <= now) date = dateAfter(repeat, date)
  if (repeat.until !== null && date > repeat.until) return null

  return tx.task.create({
    data: {
      userId: task.userId,
      categoryId: task.categoryId,
      title: task.title,
      description: task.description,
      priority: task.priority,
      dueAt: dueInstant({ date, time: due.time }, zone),
      dueHasTime: task.dueHasTime,
      ...repeatFields(repeat),
      repeatDate: toDate(date),
      repeatedFromId: task.id,
      // The same moment in both, so removeNextTask can tell whether it was changed since.
      createdAt: now,
      updatedAt: now,
      subtasks: {
        create: task.subtasks.map(({ title, position }) => ({ title, position })),
      },
    },
    select: taskSelect,
  })
}

/**
 * Takes back the task added when this one was finished, as when finishing it is undone. Once
 * someone has worked on that next task it stays, and it carries the repeat on from there.
 */
export async function removeNextTask(tx: Prisma.TransactionClient, id: string) {
  const { subtasks, repeatedAs: next } = await tx.task.findUniqueOrThrow({
    where: { id },
    select: {
      subtasks: { select: { title: true }, orderBy: subtaskOrder },
      repeatedAs: {
        select: {
          id: true,
          createdAt: true,
          updatedAt: true,
          subtasks: { select: { title: true, isCompleted: true }, orderBy: subtaskOrder },
          _count: { select: { blocks: true, times: true } },
        },
      },
    },
  })
  if (!next) return

  const isUntouched =
    next.updatedAt.getTime() === next.createdAt.getTime() &&
    next._count.blocks === 0 &&
    next._count.times === 0 &&
    next.subtasks.length === subtasks.length &&
    next.subtasks.every(
      (subtask, i) => !subtask.isCompleted && subtask.title === subtasks[i]?.title,
    )
  if (isUntouched) {
    await tx.task.delete({ where: { id: next.id } })
    return
  }
  await tx.task.update({ where: { id: next.id }, data: { repeatedFromId: null } })
  await tx.task.update({ where: { id }, data: repeatFields(null) })
}
