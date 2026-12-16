import { type Request, Router } from 'express'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { dueInstant, localDue } from '../../lib/time-zones.js'
import { AppError, invalidFields } from '../../utils/app-error.js'
import { dayRange } from '../../utils/list-query.js'
import { idParam, notFound } from '../../utils/params.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { entrySelect, entryView, secondsOf } from './entry.view.js'
import {
  CreateEntrySchema,
  EntriesQuerySchema,
  StartTimerSchema,
  UpdateEntrySchema,
} from './time.schemas.js'

const DAY_MS = 24 * 60 * 60 * 1000

type Tx = Prisma.TransactionClient

/** A task named in a request must be the person's own. */
async function assertOwnTask(tx: Tx, userId: string, taskId: string | null | undefined) {
  if (!taskId) return
  const task = await tx.task.findFirst({ where: { id: taskId, userId }, select: { id: true } })
  if (!task) throw invalidFields({ taskId: ['Choose one of your tasks.'] })
}

/** Holds the person's row until the change is saved, so two timers can't start at once. */
const lockPerson = (tx: Tx, userId: string) =>
  tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`

/** Time can only be added for what already happened, a day at most, beside the rest. */
async function assertFits(
  tx: Tx,
  userId: string,
  zone: string,
  times: { startedAt: Date; endedAt: Date | null; ignoreId?: string },
) {
  const now = new Date()
  const { startedAt, endedAt } = times
  if (startedAt > now) throw invalidFields({ start: ['That time hasn’t come yet.'] })
  if (endedAt) {
    if (endedAt <= startedAt) throw invalidFields({ end: ['End it after it starts.'] })
    if (endedAt > now) throw invalidFields({ end: ['That time hasn’t come yet.'] })
    if (endedAt.getTime() - startedAt.getTime() > DAY_MS) {
      throw invalidFields({ end: ['Keep it to a day at most.'] })
    }
  }
  const until = endedAt ?? now
  const other = await tx.timeEntry.findFirst({
    where: {
      userId,
      ...(times.ignoreId && { id: { not: times.ignoreId } }),
      startedAt: { lt: until },
      OR: [{ endedAt: null }, { endedAt: { gt: startedAt } }],
    },
    select: { startedAt: true, endedAt: true },
    orderBy: { startedAt: 'asc' },
  })
  if (other) {
    const from = localDue(other.startedAt, true, zone).time
    const to = other.endedAt ? localDue(other.endedAt, true, zone).time : 'now'
    throw invalidFields({ start: [`This overlaps time you already have, from ${from} to ${to}.`] })
  }
}

const runningOf = (userId: string) =>
  prisma.timeEntry.findFirst({ where: { userId, endedAt: null }, select: entrySelect })

async function ownEntry(req: Request) {
  const { userId } = currentAuth(req)
  const id = idParam(req.params.id, 'time record')
  const entry = await prisma.timeEntry.findFirst({
    where: { id, userId },
    select: { ...entrySelect, taskId: true },
  })
  if (!entry) throw notFound('time record')
  return entry
}

export function createTimeRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  /** Ended records in a range of days, or of one task, newest first, with the running timer. */
  router.get('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const query = EntriesQuerySchema.parse(req.query)
    const where: Prisma.TimeEntryWhereInput =
      'taskId' in query
        ? { userId, taskId: query.taskId, endedAt: { not: null } }
        : { userId, startedAt: dayRange(timeZone, query.from, query.to), endedAt: { not: null } }
    const [entries, running] = await Promise.all([
      prisma.timeEntry.findMany({ where, select: entrySelect, orderBy: { startedAt: 'desc' } }),
      runningOf(userId),
    ])
    res.json({
      timeZone,
      entries: entries.map((entry) => entryView(entry, timeZone)),
      totalSeconds: entries.reduce((total, entry) => total + (secondsOf(entry) ?? 0), 0),
      running: running && entryView(running, timeZone),
    })
  })

  router.get('/running', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const running = await runningOf(userId)
    res.json({ entry: running && entryView(running, timeZone) })
  })

  /** Starts the timer. One already running stops first, and comes back as `stopped`. */
  router.post('/timer/start', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const input = StartTimerSchema.parse(req.body)
    const { entry, stopped } = await prisma.$transaction(async (tx) => {
      await lockPerson(tx, userId)
      await assertOwnTask(tx, userId, input.taskId)
      const now = new Date()
      const running = await tx.timeEntry.findFirst({ where: { userId, endedAt: null } })
      const stopped =
        running &&
        (await tx.timeEntry.update({
          where: { id: running.id },
          data: { endedAt: stopTime(running.startedAt, now) },
          select: entrySelect,
        }))
      const entry = await tx.timeEntry.create({
        data: { userId, taskId: input.taskId ?? null, label: input.label ?? null, startedAt: now },
        select: entrySelect,
      })
      return { entry, stopped }
    })
    res.status(201).json({
      entry: entryView(entry, timeZone),
      stopped: stopped && entryView(stopped, timeZone),
    })
  })

  router.post('/timer/stop', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const running = await prisma.timeEntry.findFirst({ where: { userId, endedAt: null } })
    if (!running) throw new AppError(409, 'NOT_RUNNING', 'The timer isn’t running.')
    const entry = await prisma.timeEntry.update({
      where: { id: running.id },
      data: { endedAt: stopTime(running.startedAt, new Date()) },
      select: entrySelect,
    })
    res.json({ entry: entryView(entry, timeZone) })
  })

  /** Time added by hand. */
  router.post('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const input = CreateEntrySchema.parse(req.body)
    const startedAt = dueInstant({ date: input.date, time: input.start }, timeZone)
    const endedAt = dueInstant({ date: input.date, time: input.end }, timeZone)
    const entry = await prisma.$transaction(async (tx) => {
      await lockPerson(tx, userId)
      await assertOwnTask(tx, userId, input.taskId)
      await assertFits(tx, userId, timeZone, { startedAt, endedAt })
      return tx.timeEntry.create({
        data: {
          userId,
          taskId: input.taskId ?? null,
          label: input.label ?? null,
          startedAt,
          endedAt,
        },
        select: entrySelect,
      })
    })
    res.status(201).json({ entry: entryView(entry, timeZone) })
  })

  /**
   * Changes a record. A new date moves both ends to it; a running timer can change when it
   * started, but its end comes from stopping it.
   */
  router.patch('/:id', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const current = await ownEntry(req)
    const input = UpdateEntrySchema.parse(req.body)
    const isRunning = current.endedAt === null
    if (isRunning && input.end !== undefined) {
      throw invalidFields({ end: ['Stop the timer to end it.'] })
    }
    const was = entryView(current, timeZone)
    const date = input.date ?? was.date
    const startedAt =
      input.date || input.start
        ? dueInstant({ date, time: input.start ?? was.start }, timeZone)
        : current.startedAt
    const endedAt =
      isRunning || !(input.date || input.end)
        ? current.endedAt
        : dueInstant({ date, time: input.end ?? was.end }, timeZone)
    const timesChange = startedAt !== current.startedAt || endedAt !== current.endedAt

    const entry = await prisma.$transaction(async (tx) => {
      await lockPerson(tx, userId)
      await assertOwnTask(tx, userId, input.taskId)
      if (timesChange) {
        await assertFits(tx, userId, timeZone, { startedAt, endedAt, ignoreId: current.id })
      }
      return tx.timeEntry.update({
        where: { id: current.id },
        data: {
          ...(input.taskId !== undefined && { taskId: input.taskId }),
          ...(input.label !== undefined && { label: input.label }),
          startedAt,
          endedAt,
        },
        select: entrySelect,
      })
    })
    res.json({ entry: entryView(entry, timeZone) })
  })

  /** Deletes a record for good. Deleting the running timer throws its time away. */
  router.delete('/:id', async (req, res) => {
    const entry = await ownEntry(req)
    await prisma.timeEntry.delete({ where: { id: entry.id } })
    res.status(204).end()
  })

  return router
}

/** A record always ends after it starts, even if the timer is stopped at once. */
const stopTime = (startedAt: Date, now: Date) =>
  now > startedAt ? now : new Date(startedAt.getTime() + 1000)
