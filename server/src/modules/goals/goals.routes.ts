import { type Request, Router } from 'express'
import { prisma } from '../../lib/prisma.js'
import { rethrowAs } from '../../lib/prisma-errors.js'
import { localDate, toDate } from '../../lib/time-zones.js'
import { AppError, invalidFields } from '../../utils/app-error.js'
import { assertCompleteOrder, idParam, notFound } from '../../utils/params.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { OrderSchema } from '../categories/categories.schemas.js'
import { goalSelect, goalView, milestoneOrder, milestoneSelect } from './goal.view.js'
import {
  CreateGoalSchema,
  CreateMilestoneSchema,
  MAX_GOALS,
  MAX_MILESTONES,
  UpdateGoalSchema,
  UpdateMilestoneSchema,
} from './goals.schemas.js'

const goalNotFound = () => notFound('goal')
const today = (req: Request) => localDate(new Date(), currentAuth(req).timeZone)

/** The period fields for what a client sent, or none when the period stays as it is. */
async function periodFields(userId: string, input: { month?: string; semesterId?: string }) {
  if (input.month !== undefined) return { month: toDate(`${input.month}-01`), semesterId: null }
  if (input.semesterId === undefined) return {}
  const semester = await prisma.semester.findFirst({
    where: { id: input.semesterId, userId },
    select: { id: true },
  })
  if (!semester) throw invalidFields({ semesterId: ['Choose one of your semesters.'] })
  return { month: null, semesterId: semester.id }
}

export function createGoalsRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const { userId } = currentAuth(req)
    const rows = await prisma.goal.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: goalSelect,
    })
    const day = today(req)
    const goals = rows
      .map((row) => goalView(row, day))
      // Sorted by when their period starts; the order they were added breaks ties.
      .sort((a, b) => a.period.startsOn.localeCompare(b.period.startsOn))
    res.json({ today: day, goals })
  })

  router.post('/', async (req, res) => {
    const { userId } = currentAuth(req)
    const { title, month, semesterId, target, current, unit, milestones } = CreateGoalSchema.parse(
      req.body,
    )
    if ((await prisma.goal.count({ where: { userId } })) >= MAX_GOALS) {
      throw new AppError(409, 'LIMIT_REACHED', `You can have up to ${MAX_GOALS} goals.`)
    }
    const goal = await prisma.goal.create({
      data: {
        userId,
        title,
        ...(await periodFields(userId, { month, semesterId })),
        ...(target !== undefined && {
          targetValue: target,
          currentValue: current ?? 0,
          unit: unit ?? null,
        }),
        milestones: {
          create: (milestones ?? []).map((milestone, position) => ({ title: milestone, position })),
        },
      },
      select: goalSelect,
    })
    res.status(201).json({ goal: goalView(goal, today(req)) })
  })

  router.patch('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'goal')
    const { title, month, semesterId, target, current, unit } = UpdateGoalSchema.parse(req.body)
    const saved = await prisma.goal.findFirst({
      where: { id, userId },
      select: { targetValue: true },
    })
    if (!saved) throw goalNotFound()
    const changesNumber = target !== undefined || current !== undefined || unit !== undefined
    if (changesNumber && saved.targetValue === null) {
      throw invalidFields({ target: ['This goal is measured by its milestones.'] })
    }
    const goal = await prisma.goal
      .update({
        where: { id, userId },
        data: {
          title,
          ...(await periodFields(userId, { month, semesterId })),
          targetValue: target,
          currentValue: current,
          unit,
        },
        select: goalSelect,
      })
      .catch(rethrowAs({ notFound: goalNotFound }))
    res.json({ goal: goalView(goal, today(req)) })
  })

  // Its milestones go with it (ON DELETE CASCADE).
  router.delete('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'goal')
    const { count } = await prisma.goal.deleteMany({ where: { id, userId } })
    if (count === 0) throw goalNotFound()
    res.status(204).end()
  })

  router.use('/:goalId/milestones', createMilestonesRouter())
  return router
}

/** The parent goal's id, after checking it is the signed-in person's and has milestones. */
async function ownGoalId(req: Request): Promise<string> {
  const params = req.params as Record<string, string | undefined>
  const goalId = idParam(params.goalId, 'goal')
  const goal = await prisma.goal.findFirst({
    where: { id: goalId, userId: currentAuth(req).userId },
    select: { targetValue: true },
  })
  if (!goal) throw goalNotFound()
  if (goal.targetValue !== null) {
    throw new AppError(
      409,
      'MEASURED_BY_NUMBER',
      'This goal is measured by a number, not milestones.',
    )
  }
  return goalId
}

function createMilestonesRouter(): Router {
  const router = Router({ mergeParams: true })
  const milestoneNotFound = () => notFound('milestone')

  router.post('/', async (req, res) => {
    const goalId = await ownGoalId(req)
    const { title } = CreateMilestoneSchema.parse(req.body)
    const { _count, _max } = await prisma.milestone.aggregate({
      where: { goalId },
      _count: { _all: true },
      _max: { position: true },
    })
    if (_count._all >= MAX_MILESTONES) {
      throw new AppError(
        409,
        'LIMIT_REACHED',
        `A goal can have up to ${MAX_MILESTONES} milestones.`,
      )
    }
    const milestone = await prisma.milestone.create({
      data: { goalId, title, position: (_max.position ?? -1) + 1 },
      select: milestoneSelect,
    })
    res.status(201).json({ milestone })
  })

  // Declared before /:milestoneId so "order" is never read as an id.
  router.put('/order', async (req, res) => {
    const goalId = await ownGoalId(req)
    const { ids } = OrderSchema.parse(req.body)
    const owned = await prisma.milestone.findMany({ where: { goalId }, select: { id: true } })
    assertCompleteOrder(
      ids,
      owned.map((milestone) => milestone.id),
      'milestones',
    )
    await prisma.$transaction(
      ids.map((id, position) =>
        prisma.milestone.update({ where: { id, goalId }, data: { position } }),
      ),
    )
    const milestones = await prisma.milestone.findMany({
      where: { goalId },
      orderBy: milestoneOrder,
      select: milestoneSelect,
    })
    res.json({ milestones })
  })

  router.patch('/:milestoneId', async (req, res) => {
    const goalId = await ownGoalId(req)
    const id = idParam(req.params.milestoneId, 'milestone')
    const input = UpdateMilestoneSchema.parse(req.body)
    const milestone = await prisma.milestone
      .update({ where: { id, goalId }, data: input, select: milestoneSelect })
      .catch(rethrowAs({ notFound: milestoneNotFound }))
    res.json({ milestone })
  })

  router.delete('/:milestoneId', async (req, res) => {
    const goalId = await ownGoalId(req)
    const id = idParam(req.params.milestoneId, 'milestone')
    const { count } = await prisma.milestone.deleteMany({ where: { id, goalId } })
    if (count === 0) throw milestoneNotFound()
    res.status(204).end()
  })

  return router
}
