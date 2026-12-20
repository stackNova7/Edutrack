import { type Request, Router } from 'express'
import { prisma } from '../../lib/prisma.js'
import {
  addDays,
  fromDate,
  localDate,
  startOfDay,
  toDate,
  weekdayOf,
} from '../../lib/time-zones.js'
import { invalidFields } from '../../utils/app-error.js'
import { academicItemSelect, toAcademicItemView } from '../academics/academic-item.view.js'
import { OPEN_STATUSES } from '../academics/academic-status.js'
import { unauthenticated } from '../auth/errors.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { taskSelect, toTaskView } from '../tasks/task.view.js'
import { readPreferences } from '../users/preferences.js'
import { SaveReviewSchema, WeekParamSchema } from './reviews.schemas.js'

const REVIEWS_LISTED = 104

const reviewSelect = {
  weekOf: true,
  wentWell: true,
  toChange: true,
  nextFocus: true,
  updatedAt: true,
} as const

const reviewView = ({ weekOf, ...review }: { weekOf: Date } & Record<string, unknown>) => ({
  weekOf: fromDate(weekOf),
  ...review,
})

/**
 * The week a request is about: its first day, which must start a week the way the person's
 * weeks run, and must have begun already.
 */
async function weekOf(req: Request) {
  const { userId, timeZone } = currentAuth(req)
  const { weekOf: date } = WeekParamSchema.parse(req.params)
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { preferences: true },
  })
  if (!user) throw unauthenticated()
  const startsOn = readPreferences(user.preferences).weekStartsOn
  if (weekdayOf(date) !== startsOn) {
    const day = startsOn === 'mon' ? 'Monday' : 'Sunday'
    throw invalidFields({ weekOf: [`Use the first day of a week, a ${day}.`] })
  }
  if (date > localDate(new Date(), timeZone)) {
    throw invalidFields({ weekOf: ['That week hasn’t started yet.'] })
  }
  return { userId, timeZone, date }
}

/**
 * A short look back on each week: what the person wrote about it, and the work due that week
 * that slipped, so it can be moved or finished from the review.
 */
export function createReviewsRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const { userId } = currentAuth(req)
    const rows = await prisma.weeklyReview.findMany({
      where: { userId },
      orderBy: { weekOf: 'desc' },
      take: REVIEWS_LISTED,
      select: reviewSelect,
    })
    res.json({ reviews: rows.map(reviewView) })
  })

  router.get('/:weekOf', async (req, res) => {
    const { userId, timeZone, date } = await weekOf(req)
    const now = new Date()
    const week = { gte: startOfDay(timeZone, date), lt: startOfDay(timeZone, addDays(date, 7)) }
    // Past its due moment and still open. Exams aren't handed in, so they can't slip.
    const due = { gte: week.gte, lt: week.lt < now ? week.lt : now }

    const [review, tasks, items] = await Promise.all([
      prisma.weeklyReview.findUnique({
        where: { userId_weekOf: { userId, weekOf: toDate(date) } },
        select: reviewSelect,
      }),
      prisma.task.findMany({
        where: { userId, archivedAt: null, status: { not: 'completed' }, dueAt: due },
        orderBy: [{ dueAt: 'asc' }, { id: 'asc' }],
        select: taskSelect,
      }),
      prisma.academicItem.findMany({
        where: { userId, status: { in: OPEN_STATUSES }, type: { not: 'exam' }, dueAt: due },
        orderBy: [{ dueAt: 'asc' }, { id: 'asc' }],
        select: academicItemSelect,
      }),
    ])

    res.json({
      weekOf: date,
      review: review && reviewView(review),
      slipped: {
        tasks: tasks.map((task) => toTaskView(task, timeZone, now)),
        academicItems: items.map((item) => toAcademicItemView(item, timeZone, now)),
      },
    })
  })

  router.put('/:weekOf', async (req, res) => {
    const { userId, date } = await weekOf(req)
    const notes = SaveReviewSchema.parse(req.body)
    const where = { userId_weekOf: { userId, weekOf: toDate(date) } }

    // A review emptied of every note is no review at all.
    if (!notes.wentWell && !notes.toChange && !notes.nextFocus) {
      await prisma.weeklyReview.deleteMany({ where: { userId, weekOf: toDate(date) } })
      res.json({ review: null })
      return
    }
    const review = await prisma.weeklyReview.upsert({
      where,
      create: { userId, weekOf: toDate(date), ...notes },
      update: notes,
      select: reviewSelect,
    })
    res.json({ review: reviewView(review) })
  })

  return router
}
