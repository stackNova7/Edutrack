import { Router } from 'express'
import { prisma } from '../../lib/prisma.js'
import { DateRangeSchema, dueView } from '../../utils/due.js'
import { dayRange } from '../../utils/list-query.js'
import { isItemOverdue, isOpen } from '../academics/academic-status.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { isTaskOverdue } from '../tasks/task.view.js'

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

/** Everything with a due date, in one list. Planned blocks have their own feed in /schedule. */
export function createCalendarRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const { from, to } = DateRangeSchema.parse(req.query)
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
