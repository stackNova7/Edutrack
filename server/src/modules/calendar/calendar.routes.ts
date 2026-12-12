import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { daysBetween } from '../../lib/time-zones.js'
import { DateSchema, dueView } from '../../utils/due.js'
import { dayRange } from '../../utils/list-query.js'
import { isItemOverdue, isOpen } from '../academics/academic-status.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { isTaskOverdue } from '../tasks/task.view.js'

/** A month grid is 42 days; this leaves room for a client that loads the months around it. */
const MAX_DAYS = 92

const CalendarQuerySchema = z
  .object({ from: DateSchema, to: DateSchema })
  .refine(({ from, to }) => from <= to, {
    path: ['to'],
    message: 'to must be on or after from.',
  })
  .refine(({ from, to }) => daysBetween(from, to) < MAX_DAYS, {
    path: ['to'],
    message: `Ask for up to ${MAX_DAYS} days at a time.`,
  })

type Entry = {
  id: string
  title: string
  due: { date: string; time: string | null } | null
}

/** By day; within a day, entries without a time come first, as calendars show them. */
function byDayThenTime(a: Entry, b: Entry): number {
  const key = ({ due }: Entry) => `${due?.date ?? ''} ${due?.time ?? ''}`
  return key(a).localeCompare(key(b)) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
}

/** Everything with a date, in one list: tasks and academic items now, planned sessions later. */
export function createCalendarRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const { from, to } = CalendarQuerySchema.parse(req.query)
    const dueAt = dayRange(timeZone, from, to)
    const now = new Date()

    const [tasks, items] = await Promise.all([
      prisma.task.findMany({
        where: { userId, archivedAt: null, dueAt },
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          category: { select: { id: true, name: true, color: true } },
          dueAt: true,
          dueHasTime: true,
        },
      }),
      prisma.academicItem.findMany({
        where: { userId, dueAt },
        select: {
          id: true,
          title: true,
          status: true,
          type: true,
          subject: { select: { id: true, name: true } },
          dueAt: true,
          dueHasTime: true,
        },
      }),
    ])

    const entries = [
      ...tasks.map((task) => ({
        kind: 'task' as const,
        id: task.id,
        title: task.title,
        due: dueView(task, timeZone),
        status: task.status,
        isDone: task.status === 'completed',
        isOverdue: isTaskOverdue(task, now),
        priority: task.priority,
        category: task.category,
      })),
      ...items.map((item) => ({
        kind: 'academic' as const,
        id: item.id,
        title: item.title,
        due: dueView(item, timeZone),
        status: item.status,
        isDone: !isOpen(item.status),
        isOverdue: isItemOverdue(item, now),
        type: item.type,
        subject: item.subject,
      })),
    ].sort(byDayThenTime)

    res.json({ from, to, timeZone, entries })
  })

  return router
}
