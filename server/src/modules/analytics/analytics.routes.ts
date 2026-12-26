import { Router } from 'express'
import { prisma } from '../../lib/prisma.js'
import { fromDate, localDate, startOfDay, toDate } from '../../lib/time-zones.js'
import { DateRangeSchema } from '../../utils/due.js'
import { overdueItems } from '../academics/academic-filters.js'
import { isOpen, OPEN_STATUSES } from '../academics/academic-status.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { goalSelect, goalView } from '../goals/goal.view.js'
import { occurrences, patternOf } from '../schedule/occurrences.js'
import { overdueTasks } from '../tasks/task-filters.js'
import { boundsOf, datesBetween, habitTally, percentOf, secondsByDay } from './tally.js'

interface CategoryRef {
  id: string
  name: string
  color: string
}

interface CategoryTally {
  category: CategoryRef | null
  completed: number
  plannedMinutes: number
  trackedSeconds: number
}

const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0)
const minutes = (seconds: number) => Math.round(seconds / 60)

/** Adds a moment to the count of the day it falls on, if that day is in the period. */
function countOn(counts: Map<string, number>, moment: Date | null, zone: string) {
  if (moment === null) return
  const date = localDate(moment, zone)
  if (counts.has(date)) counts.set(date, (counts.get(date) ?? 0) + 1)
}

/**
 * How a stretch of days went: what got finished, what was due, the time planned and tracked, by
 * category, and the habits and goals of those days. Everything comes from the person's own
 * records; nothing is estimated.
 */
export function createAnalyticsRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const { from, to } = DateRangeSchema.parse(req.query)
    const now = new Date()
    const dates = datesBetween(from, to)
    const period = { gte: startOfDay(timeZone, from), lt: startOfDay(timeZone, to, 1) }
    const days = { gte: toDate(from), lte: toDate(to) }

    const [
      doneTasks,
      doneItems,
      taskDue,
      itemDue,
      openTasks,
      openItems,
      lateTasks,
      lateItems,
      blocks,
      entries,
      habits,
      goals,
    ] = await Promise.all([
      prisma.task.findMany({
        where: { userId, completedAt: period },
        select: { completedAt: true, category: { select: { id: true, name: true, color: true } } },
      }),
      // Work counts as done on the day it was handed in, as on the dashboard.
      prisma.academicItem.findMany({
        where: {
          userId,
          OR: [{ submittedAt: period }, { submittedAt: null, completedAt: period }],
        },
        select: { submittedAt: true, completedAt: true },
      }),
      prisma.task.findMany({
        where: {
          userId,
          dueAt: period,
          OR: [{ archivedAt: null }, { status: 'completed' }],
        },
        select: { status: true },
      }),
      prisma.academicItem.findMany({ where: { userId, dueAt: period }, select: { status: true } }),
      prisma.task.count({ where: { userId, archivedAt: null, status: { not: 'completed' } } }),
      prisma.academicItem.count({ where: { userId, status: { in: OPEN_STATUSES } } }),
      prisma.task.count({ where: { userId, archivedAt: null, ...overdueTasks(now) } }),
      prisma.academicItem.count({ where: { userId, ...overdueItems(now) } }),
      prisma.scheduleBlock.findMany({
        where: {
          userId,
          startsOn: { lte: days.lte },
          OR: [{ endsOn: null }, { endsOn: { gte: days.gte } }],
        },
        select: {
          startsOn: true,
          endsOn: true,
          repeatsOn: true,
          startMinute: true,
          endMinute: true,
          category: { select: { id: true, name: true, color: true } },
          days: { where: { date: days }, select: { date: true, state: true } },
        },
      }),
      prisma.timeEntry.findMany({
        where: {
          userId,
          startedAt: { lt: period.lt },
          OR: [{ endedAt: null }, { endedAt: { gt: period.gte } }],
        },
        select: {
          startedAt: true,
          endedAt: true,
          task: { select: { category: { select: { id: true, name: true, color: true } } } },
        },
      }),
      prisma.habit.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          name: true,
          days: true,
          timesPerWeek: true,
          startsOn: true,
          checkIns: { where: { date: days }, select: { date: true } },
        },
      }),
      prisma.goal.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: goalSelect,
      }),
    ])

    // Each category once, and "no category" as null.
    const byCategory = new Map<string | null, CategoryTally>()
    const tallyOf = (category: CategoryRef | null) => {
      const key = category?.id ?? null
      let tally = byCategory.get(key)
      if (!tally) {
        tally = { category, completed: 0, plannedMinutes: 0, trackedSeconds: 0 }
        byCategory.set(key, tally)
      }
      return tally
    }

    const completedOn = new Map(dates.map((date) => [date, 0]))
    for (const task of doneTasks) {
      countOn(completedOn, task.completedAt, timeZone)
      tallyOf(task.category).completed += 1
    }
    for (const item of doneItems)
      countOn(completedOn, item.submittedAt ?? item.completedAt, timeZone)

    const plannedOn = new Map(dates.map((date) => [date, 0]))
    const plannedDoneOn = new Map(dates.map((date) => [date, 0]))
    for (const { days: states, category, startMinute, endMinute, ...block } of blocks) {
      const length = endMinute - startMinute
      for (const day of occurrences(patternOf(block), states, from, to)) {
        plannedOn.set(day.date, (plannedOn.get(day.date) ?? 0) + length)
        if (day.isCompleted)
          plannedDoneOn.set(day.date, (plannedDoneOn.get(day.date) ?? 0) + length)
        tallyOf(category).plannedMinutes += length
      }
    }

    const bounds = boundsOf(dates, timeZone)
    const trackedOn = secondsByDay(entries, bounds, now)
    for (const entry of entries) {
      const seconds = sum([...secondsByDay([entry], bounds, now).values()])
      if (seconds > 0) tallyOf(entry.task?.category ?? null).trackedSeconds += seconds
    }

    const dayRows = dates.map((date) => ({
      date,
      completed: completedOn.get(date) ?? 0,
      plannedMinutes: plannedOn.get(date) ?? 0,
      plannedDoneMinutes: plannedDoneOn.get(date) ?? 0,
      trackedMinutes: minutes(trackedOn.get(date) ?? 0),
    }))

    const dueDone =
      taskDue.filter((task) => task.status === 'completed').length +
      itemDue.filter((item) => !isOpen(item.status)).length
    const dueTotal = taskDue.length + itemDue.length

    const today = localDate(now, timeZone)
    const habitRows = habits.flatMap((habit) => {
      const checkIns = habit.checkIns.map(({ date }) => fromDate(date))
      // A day checked in before it was added still counts, as it does on the Habits page.
      const startsOn = [fromDate(habit.startsOn), ...checkIns].sort()[0] ?? from
      const tally = habitTally({ ...habit, startsOn, checkIns }, from, to)
      if (!tally) return []
      const percent = percentOf(tally.done, tally.expected) ?? 0
      return [{ id: habit.id, name: habit.name, ...tally, percent }]
    })

    const goalRows = goals
      .map((goal) => goalView(goal, today))
      .filter(({ period: { startsOn, endsOn } }) => startsOn <= to && endsOn >= from)
      .sort((a, b) => a.period.endsOn.localeCompare(b.period.endsOn))

    const categories = [...byCategory.values()]
      .map(({ trackedSeconds, ...tally }) => ({
        ...tally,
        trackedMinutes: minutes(trackedSeconds),
      }))
      .filter((tally) => tally.completed + tally.plannedMinutes + tally.trackedMinutes > 0)
      .sort(
        (a, b) =>
          b.trackedMinutes - a.trackedMinutes ||
          b.completed - a.completed ||
          b.plannedMinutes - a.plannedMinutes ||
          // Named categories before "no category", then by name.
          Number(a.category === null) - Number(b.category === null) ||
          (a.category?.name ?? '').localeCompare(b.category?.name ?? ''),
      )

    res.json({
      from,
      to,
      today,
      timeZone,
      /** Finished in the period, whenever it was due. */
      completed: {
        total: doneTasks.length + doneItems.length,
        tasks: doneTasks.length,
        academicItems: doneItems.length,
      },
      /** Due in the period, how much of it is done, and that as a percentage. */
      due: { total: dueTotal, completed: dueDone, percent: percentOf(dueDone, dueTotal) },
      /** Where things stand right now, whatever the period. */
      now: {
        open: { total: openTasks + openItems, tasks: openTasks, academicItems: openItems },
        overdue: { total: lateTasks + lateItems, tasks: lateTasks, academicItems: lateItems },
      },
      time: {
        plannedMinutes: sum(dayRows.map((day) => day.plannedMinutes)),
        plannedDoneMinutes: sum(dayRows.map((day) => day.plannedDoneMinutes)),
        trackedMinutes: sum(dayRows.map((day) => day.trackedMinutes)),
      },
      days: dayRows,
      categories,
      habits: habitRows,
      goals: goalRows,
    })
  })

  return router
}
