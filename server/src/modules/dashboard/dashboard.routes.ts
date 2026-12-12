import { Router } from 'express'
import { prisma } from '../../lib/prisma.js'
import { localDate, startOfDay, startOfWeek } from '../../lib/time-zones.js'
import { dayRange } from '../../utils/list-query.js'
import { overdueItems } from '../academics/academic-filters.js'
import { academicItemSelect, toAcademicItemView } from '../academics/academic-item.view.js'
import { isOpen, OPEN_STATUSES } from '../academics/academic-status.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { unauthenticated } from '../auth/errors.js'
import { overdueTasks } from '../tasks/task-filters.js'
import { taskSelect, toTaskView } from '../tasks/task.view.js'
import { readPreferences } from '../users/preferences.js'

const TODAY_TASKS_SHOWN = 50
const DEADLINES_SHOWN = 5

const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0)

/** Adds up `groupBy` status counts into "3 of 8 done". */
function tally<Status>(
  groups: { status: Status; _count: { _all: number } }[],
  isDone: (status: Status) => boolean,
) {
  return {
    total: sum(groups.map((group) => group._count._all)),
    completed: sum(groups.filter((g) => isDone(g.status)).map((group) => group._count._all)),
  }
}

/** What the dashboard needs in one request: today, what's next, what's late, and the week. */
export function createDashboardRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { preferences: true },
    })
    if (!user) throw unauthenticated()

    const now = new Date()
    const weekStart = startOfWeek(timeZone, now, readPreferences(user.preferences).weekStartsOn)
    const weekDays = Array.from({ length: 7 }, (_, day) => startOfDay(timeZone, weekStart, day))
    const week = { gte: weekStart, lt: startOfDay(timeZone, weekStart, 7) }

    const dueToday = { userId, archivedAt: null, dueAt: dayRange(timeZone, now) }
    // Archiving a finished task is tidying up; it shouldn't take back the week's progress.
    const tasksDueThisWeek = {
      userId,
      dueAt: week,
      OR: [{ archivedAt: null }, { status: 'completed' as const }],
    }

    const [
      todayTasks,
      todayGroups,
      deadlines,
      lateTasks,
      lateItems,
      taskWeek,
      itemWeek,
      doneTasks,
      doneItems,
    ] = await Promise.all([
      prisma.task.findMany({
        where: dueToday,
        // Open tasks first, the soonest and most urgent at the top.
        orderBy: [
          { completedAt: { sort: 'asc', nulls: 'first' } },
          { dueAt: 'asc' },
          { priority: 'desc' },
          { id: 'asc' },
        ],
        take: TODAY_TASKS_SHOWN,
        select: taskSelect,
      }),
      prisma.task.groupBy({ by: ['status'], where: dueToday, _count: { _all: true } }),
      prisma.academicItem.findMany({
        where: { userId, status: { in: OPEN_STATUSES }, dueAt: { gte: now } },
        orderBy: [{ dueAt: 'asc' }, { id: 'asc' }],
        take: DEADLINES_SHOWN,
        select: academicItemSelect,
      }),
      prisma.task.count({ where: { userId, archivedAt: null, ...overdueTasks(now) } }),
      prisma.academicItem.count({ where: { userId, ...overdueItems(now) } }),
      prisma.task.groupBy({ by: ['status'], where: tasksDueThisWeek, _count: { _all: true } }),
      prisma.academicItem.groupBy({
        by: ['status'],
        where: { userId, dueAt: week },
        _count: { _all: true },
      }),
      prisma.task.findMany({
        where: { userId, completedAt: week },
        select: { completedAt: true },
      }),
      // Work counts as done on the day it was handed in, not when the grade arrived.
      prisma.academicItem.findMany({
        where: {
          userId,
          OR: [{ submittedAt: week }, { submittedAt: null, completedAt: week }],
        },
        select: { submittedAt: true, completedAt: true },
      }),
    ])

    const doneOn = new Map<string, number>()
    const doneAt = [
      ...doneTasks.map((task) => task.completedAt),
      ...doneItems.map((item) => item.submittedAt ?? item.completedAt),
    ]
    for (const moment of doneAt) {
      if (moment === null) continue
      const date = localDate(moment, timeZone)
      doneOn.set(date, (doneOn.get(date) ?? 0) + 1)
    }
    const days = weekDays.map((day) => {
      const date = localDate(day, timeZone)
      return { date, completed: doneOn.get(date) ?? 0 }
    })

    const tasksDue = tally(taskWeek, (status) => status === 'completed')
    const itemsDue = tally(itemWeek, (status) => !isOpen(status))

    res.json({
      date: localDate(now, timeZone),
      timeZone,
      today: {
        ...tally(todayGroups, (status) => status === 'completed'),
        tasks: todayTasks.map((task) => toTaskView(task, timeZone, now)),
      },
      deadlines: deadlines.map((item) => toAcademicItemView(item, timeZone, now)),
      overdue: { total: lateTasks + lateItems, tasks: lateTasks, academicItems: lateItems },
      week: {
        from: days[0]?.date,
        to: days[6]?.date,
        /** Finished this week, whenever it was due, per day for the chart. */
        completed: sum(days.map((day) => day.completed)),
        days,
        /** Due this week, and how much of that is done. */
        due: {
          total: tasksDue.total + itemsDue.total,
          completed: tasksDue.completed + itemsDue.completed,
        },
      },
    })
  })

  return router
}
