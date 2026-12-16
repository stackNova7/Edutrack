import { type Request, Router } from 'express'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { rethrowAs } from '../../lib/prisma-errors.js'
import { fromDate, localDate, toDate } from '../../lib/time-zones.js'
import { AppError, invalidFields } from '../../utils/app-error.js'
import { DateRangeSchema, DateSchema } from '../../utils/due.js'
import { idParam, notFound } from '../../utils/params.js'
import { unauthenticated } from '../auth/errors.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { readPreferences } from '../users/preferences.js'
import {
  CheckInSchema,
  CreateHabitSchema,
  frequencyFields,
  UpdateHabitSchema,
} from './habits.schemas.js'
import { streakOf } from './streaks.js'

export const MAX_HABITS = 50

const habitSelect = {
  id: true,
  name: true,
  target: true,
  days: true,
  timesPerWeek: true,
  startsOn: true,
  checkIns: { select: { date: true }, orderBy: { date: 'asc' } },
} satisfies Prisma.HabitSelect

type HabitRow = Prisma.HabitGetPayload<{ select: typeof habitSelect }>

/** What "today" and "this week" mean to the person asking. */
async function calendarOf(req: Request) {
  const { userId, timeZone } = currentAuth(req)
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { preferences: true },
  })
  if (!user) throw unauthenticated()
  return {
    today: localDate(new Date(), timeZone),
    weekStartsOn: readPreferences(user.preferences).weekStartsOn,
  }
}

/** A habit as the API sends it, with its streaks. */
function toHabitView(
  { checkIns, startsOn, ...habit }: HabitRow,
  { today, weekStartsOn }: Awaited<ReturnType<typeof calendarOf>>,
) {
  const dates = checkIns.map(({ date }) => fromDate(date))
  const added = fromDate(startsOn)
  const first = dates[0]
  return {
    ...habit,
    /** The day it was added, or an earlier one that was checked in afterwards. */
    startsOn: first !== undefined && first < added ? first : added,
    streak: streakOf({ ...habit, startsOn: added, checkIns: dates }, today, weekStartsOn),
  }
}

const habitNotFound = () => notFound('habit')

export function createHabitsRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const { from, to } = DateRangeSchema.parse(req.query)
    const calendar = await calendarOf(req)
    const rows = await prisma.habit.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: habitSelect,
    })
    const habits = rows.map((row) => ({
      ...toHabitView(row, calendar),
      checkIns: row.checkIns
        .map(({ date }) => fromDate(date))
        .filter((date) => date >= from && date <= to),
    }))
    res.json({ from, to, today: calendar.today, timeZone, habits })
  })

  router.post('/', async (req, res) => {
    const { userId } = currentAuth(req)
    const { name, target, ...frequency } = CreateHabitSchema.parse(req.body)
    if ((await prisma.habit.count({ where: { userId } })) >= MAX_HABITS) {
      throw new AppError(409, 'LIMIT_REACHED', `You can have up to ${MAX_HABITS} habits.`)
    }
    const calendar = await calendarOf(req)
    const habit = await prisma.habit.create({
      data: {
        userId,
        name,
        target: target ?? null,
        ...frequencyFields(frequency),
        startsOn: toDate(calendar.today),
      },
      select: habitSelect,
    })
    res.status(201).json({ habit: toHabitView(habit, calendar) })
  })

  router.patch('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'habit')
    const { days, timesPerWeek, ...fields } = UpdateHabitSchema.parse(req.body)
    const habit = await prisma.habit
      .update({
        where: { id, userId },
        data: { ...fields, ...frequencyFields({ days, timesPerWeek }) },
        select: habitSelect,
      })
      .catch(rethrowAs({ notFound: habitNotFound }))
    res.json({ habit: toHabitView(habit, await calendarOf(req)) })
  })

  /** Checks a habit in on one day, or takes the check-in back. */
  router.put('/:id/days/:date', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const id = idParam(req.params.id, 'habit')
    const date = DateSchema.safeParse(req.params.date)
    if (!date.success) throw habitNotFound()
    const { completed } = CheckInSchema.parse(req.body)

    const habit = await prisma.habit.findFirst({ where: { id, userId }, select: { id: true } })
    if (!habit) throw habitNotFound()
    const day = { habitId: id, date: toDate(date.data) }
    if (completed) {
      if (date.data > localDate(new Date(), timeZone)) {
        throw invalidFields({ date: ['Check in today or for an earlier day.'] })
      }
      await prisma.habitCheckIn.createMany({ data: day, skipDuplicates: true })
    } else {
      await prisma.habitCheckIn.deleteMany({ where: day })
    }
    res.status(204).end()
  })

  // The check-ins go with it (ON DELETE CASCADE).
  router.delete('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'habit')
    const { count } = await prisma.habit.deleteMany({ where: { id, userId } })
    if (count === 0) throw habitNotFound()
    res.status(204).end()
  })

  return router
}
