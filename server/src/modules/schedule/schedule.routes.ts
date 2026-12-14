import { Router } from 'express'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { addDays } from '../../lib/time-zones.js'
import { invalidFields } from '../../utils/app-error.js'
import { DateRangeSchema, DateSchema } from '../../utils/due.js'
import { idParam, notFound } from '../../utils/params.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { assertOwnCategory } from '../categories/own-category.js'
import { blockSelect, toBlockView, toMinute } from './block.view.js'
import {
  firstDay,
  fitsPattern,
  fromDate,
  isRepeating,
  occurrences,
  type Pattern,
  patternOf,
  toDate,
} from './occurrences.js'
import {
  CompleteBlockSchema,
  CreateBlockSchema,
  DeleteBlockSchema,
  type RepeatInput,
  UpdateBlockSchema,
} from './schedule.schemas.js'

/** A task id from a client must name one of the person's own tasks. */
async function assertOwnTask(userId: string, taskId: string | null | undefined) {
  if (taskId === null || taskId === undefined) return
  const task = await prisma.task.findFirst({ where: { id: taskId, userId }, select: { id: true } })
  if (!task) throw invalidFields({ taskId: ['Choose one of your tasks.'] })
}

/** The minutes a block takes up. An end of 00:00 is the midnight that ends the day. */
function checkedTimes(startMinute: number, end: number) {
  const endMinute = end === 0 ? 24 * 60 : end
  if (endMinute <= startMinute) {
    throw invalidFields({ end: ['Choose an end after the start. A block ends by midnight.'] })
  }
  return { startMinute, endMinute }
}

/** Where a block falls: on one day, or from the first matching day of the week onwards. */
function patternFor(date: string, repeat: RepeatInput | null | undefined): Pattern {
  if (!repeat) return { startsOn: date, endsOn: date, repeatsOn: [] }
  const until = repeat.until ?? null
  if (until !== null && until < date) {
    throw invalidFields({ repeat: ['Choose a last day after the first one.'] })
  }
  const pattern = { startsOn: date, endsOn: until, repeatsOn: repeat.days }
  const startsOn = firstDay(pattern, date)
  if (startsOn === null) {
    throw invalidFields({ repeat: ['None of these days come before the last day.'] })
  }
  return { ...pattern, startsOn }
}

const patternFields = ({ startsOn, endsOn, repeatsOn }: Pattern) => ({
  startsOn: toDate(startsOn),
  endsOn: endsOn && toDate(endsOn),
  repeatsOn,
})

const blockNotFound = () => notFound('block')

type Transaction = Prisma.TransactionClient

/**
 * Finds a block on one of its days. The row stays locked until the change is saved, so two
 * changes at once can't both split the same repeating block.
 */
async function lockBlock(tx: Transaction, userId: string, id: string, on: string) {
  await tx.$queryRaw`
    SELECT id FROM "ScheduleBlock" WHERE id = ${id}::uuid AND "userId" = ${userId}::uuid FOR UPDATE`
  const block = await tx.scheduleBlock.findFirst({
    where: { id, userId },
    include: { days: { where: { date: toDate(on) }, select: { state: true } } },
  })
  if (!block) throw blockNotFound()
  const pattern = patternOf(block)
  const state = block.days[0]?.state
  if (!fitsPattern(pattern, on) || state === 'removed') throw blockNotFound()
  return { block, pattern, isCompleted: state === 'completed' }
}

/** Takes one day out of a repeating block. */
const removeDay = (tx: Transaction, blockId: string, date: string) =>
  tx.scheduleBlockDay.upsert({
    where: { blockId_date: { blockId, date: toDate(date) } },
    create: { blockId, date: toDate(date), state: 'removed' },
    update: { state: 'removed' },
  })

/** The last day of a repeating block that will be changed or deleted from `on`. */
const endBefore = (tx: Transaction, id: string, on: string) =>
  tx.scheduleBlock.update({ where: { id }, data: { endsOn: toDate(addDays(on, -1)) } })

export function createScheduleRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const { from, to } = DateRangeSchema.parse(req.query)
    const range = { gte: toDate(from), lte: toDate(to) }

    const rows = await prisma.scheduleBlock.findMany({
      where: {
        userId,
        startsOn: { lte: range.lte },
        OR: [{ endsOn: null }, { endsOn: { gte: range.gte } }],
      },
      select: {
        ...blockSelect,
        days: { where: { date: range }, select: { date: true, state: true } },
      },
    })

    const blocks = rows
      .flatMap(({ days, ...block }) =>
        occurrences(patternOf(block), days, from, to).map((day) => ({ block, day })),
      )
      .sort(
        (a, b) =>
          a.day.date.localeCompare(b.day.date) ||
          a.block.startMinute - b.block.startMinute ||
          a.block.endMinute - b.block.endMinute ||
          a.block.id.localeCompare(b.block.id),
      )
      .map(({ block, day }) => toBlockView(block, day))
    res.json({ from, to, timeZone, blocks })
  })

  router.post('/', async (req, res) => {
    const { userId } = currentAuth(req)
    const input = CreateBlockSchema.parse(req.body)
    const times = checkedTimes(toMinute(input.start), toMinute(input.end))
    const pattern = patternFor(input.date, input.repeat)
    await assertOwnCategory(userId, input.categoryId)
    await assertOwnTask(userId, input.taskId)

    const block = await prisma.scheduleBlock.create({
      data: {
        userId,
        title: input.title,
        categoryId: input.categoryId ?? null,
        taskId: input.taskId ?? null,
        ...times,
        ...patternFields(pattern),
      },
      select: blockSelect,
    })
    res
      .status(201)
      .json({ block: toBlockView(block, { date: pattern.startsOn, isCompleted: false }) })
  })

  router.patch('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'block')
    const { on, scope, ...input } = UpdateBlockSchema.parse(req.body)
    await assertOwnCategory(userId, input.categoryId)
    await assertOwnTask(userId, input.taskId)

    const changed = await prisma.$transaction(async (tx) => {
      const { block, pattern, isCompleted } = await lockBlock(tx, userId, id, on)
      const fields = {
        title: input.title ?? block.title,
        categoryId: input.categoryId === undefined ? block.categoryId : input.categoryId,
        taskId: input.taskId === undefined ? block.taskId : input.taskId,
        ...checkedTimes(
          input.start === undefined ? block.startMinute : toMinute(input.start),
          input.end === undefined ? block.endMinute : toMinute(input.end),
        ),
      }

      // One day of a repeating block becomes a block of its own.
      if (isRepeating(block) && scope === 'day') {
        if (input.repeat !== undefined) {
          throw invalidFields({ repeat: ['Change the days it repeats on for later days too.'] })
        }
        const date = input.date ?? on
        await removeDay(tx, id, on)
        const single = await tx.scheduleBlock.create({
          data: {
            userId,
            ...fields,
            ...patternFields(patternFor(date, null)),
            days: isCompleted
              ? { create: { date: toDate(date), state: 'completed' as const } }
              : {},
          },
          select: blockSelect,
        })
        return toBlockView(single, { date, isCompleted })
      }

      if (isRepeating(block) && input.date !== undefined) {
        throw invalidFields({ date: ['Choose other days of the week, or change only this day.'] })
      }
      const repeat: RepeatInput | null =
        input.repeat === undefined
          ? isRepeating(block)
            ? { days: pattern.repeatsOn, until: pattern.endsOn }
            : null
          : input.repeat
      const next = patternFor(input.date ?? on, repeat)
      const data = { ...fields, ...patternFields(next) }

      // Earlier days keep the old block, so what was planned and done on them stays true.
      const isFirst = !isRepeating(block) || on <= pattern.startsOn
      if (!isFirst) await endBefore(tx, id, on)
      const saved = isFirst
        ? await tx.scheduleBlock.update({ where: { id }, data, select: blockSelect })
        : await tx.scheduleBlock.create({ data: { userId, ...data }, select: blockSelect })

      const later = await tx.scheduleBlockDay.findMany({
        where: { blockId: id, date: { gte: toDate(on) } },
      })
      for (const day of later) {
        // A block that moves to another day takes its tick along.
        const date = isRepeating(block) ? fromDate(day.date) : next.startsOn
        await (fitsPattern(next, date)
          ? tx.scheduleBlockDay.update({
              where: { id: day.id },
              data: { blockId: saved.id, date: toDate(date) },
            })
          : tx.scheduleBlockDay.delete({ where: { id: day.id } }))
      }
      return toBlockView(saved, {
        date: next.startsOn,
        isCompleted: isCompleted && (next.startsOn === on || !isRepeating(block)),
      })
    })
    res.json({ block: changed })
  })

  /** Ticks a block off on one day, or takes the tick away. */
  router.put('/:id/days/:date', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'block')
    const on = DateSchema.safeParse(req.params.date)
    if (!on.success) throw blockNotFound()
    const { completed } = CompleteBlockSchema.parse(req.body)

    await prisma.$transaction(async (tx) => {
      await lockBlock(tx, userId, id, on.data)
      const day = { blockId: id, date: toDate(on.data) }
      if (completed) {
        await tx.scheduleBlockDay.createMany({
          data: { ...day, state: 'completed' },
          skipDuplicates: true,
        })
      } else {
        await tx.scheduleBlockDay.deleteMany({ where: day })
      }
    })
    res.status(204).end()
  })

  router.delete('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'block')
    const { on, scope } = DeleteBlockSchema.parse(req.query)

    await prisma.$transaction(async (tx) => {
      const { block, pattern } = await lockBlock(tx, userId, id, on)
      if (isRepeating(block) && scope === 'day') await removeDay(tx, id, on)
      else if (isRepeating(block) && on > pattern.startsOn) await endBefore(tx, id, on)
      else await tx.scheduleBlock.delete({ where: { id } })
    })
    res.status(204).end()
  })

  return router
}
