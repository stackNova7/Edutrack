import { type Request, Router } from 'express'
import { prisma } from '../../lib/prisma.js'
import { rethrowAs } from '../../lib/prisma-errors.js'
import { AppError } from '../../utils/app-error.js'
import { assertCompleteOrder, idParam, notFound } from '../../utils/params.js'
import { OrderSchema } from '../categories/categories.schemas.js'
import { currentAuth } from '../auth/require-auth.js'
import { subtaskOrder, subtaskSelect } from './task.view.js'
import { CreateSubtaskSchema, MAX_SUBTASKS, UpdateSubtaskSchema } from './tasks.schemas.js'

/** The parent task's id, after checking it belongs to the signed-in person. */
async function ownTaskId(req: Request): Promise<string> {
  const params = req.params as Record<string, string | undefined>
  const taskId = idParam(params.taskId, 'task')
  const task = await prisma.task.findFirst({
    where: { id: taskId, userId: currentAuth(req).userId },
    select: { id: true },
  })
  if (!task) throw notFound('task')
  return taskId
}

/** Mounted under /api/tasks/:taskId/subtasks, behind requireAuth. */
export function createSubtasksRouter(): Router {
  const router = Router({ mergeParams: true })

  router.post('/', async (req, res) => {
    const taskId = await ownTaskId(req)
    const input = CreateSubtaskSchema.parse(req.body)

    const { _count, _max } = await prisma.subtask.aggregate({
      where: { taskId },
      _count: { _all: true },
      _max: { position: true },
    })
    if (_count._all >= MAX_SUBTASKS) {
      throw new AppError(409, 'LIMIT_REACHED', `A task can have up to ${MAX_SUBTASKS} subtasks.`)
    }

    const subtask = await prisma.subtask.create({
      data: { taskId, title: input.title, position: (_max.position ?? -1) + 1 },
      select: subtaskSelect,
    })
    res.status(201).json({ subtask })
  })

  // Declared before /:subtaskId routes so "order" is never read as an id.
  router.put('/order', async (req, res) => {
    const taskId = await ownTaskId(req)
    const { ids } = OrderSchema.parse(req.body)

    const owned = await prisma.subtask.findMany({ where: { taskId }, select: { id: true } })
    assertCompleteOrder(
      ids,
      owned.map((subtask) => subtask.id),
      'subtasks',
    )
    await prisma.$transaction(
      ids.map((id, position) =>
        prisma.subtask.update({ where: { id, taskId }, data: { position } }),
      ),
    )

    const subtasks = await prisma.subtask.findMany({
      where: { taskId },
      orderBy: subtaskOrder,
      select: subtaskSelect,
    })
    res.json({ subtasks })
  })

  router.patch('/:subtaskId', async (req, res) => {
    const taskId = await ownTaskId(req)
    const id = idParam(req.params.subtaskId, 'subtask')
    const input = UpdateSubtaskSchema.parse(req.body)

    const subtask = await prisma.subtask
      .update({ where: { id, taskId }, data: input, select: subtaskSelect })
      .catch(rethrowAs({ notFound: () => notFound('subtask') }))
    res.json({ subtask })
  })

  router.delete('/:subtaskId', async (req, res) => {
    const taskId = await ownTaskId(req)
    const id = idParam(req.params.subtaskId, 'subtask')

    const { count } = await prisma.subtask.deleteMany({ where: { id, taskId } })
    if (count === 0) throw notFound('subtask')
    res.status(204).end()
  })

  return router
}
