import { Router } from 'express'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { rethrowAs } from '../../lib/prisma-errors.js'
import { AppError } from '../../utils/app-error.js'
import { idParam, notFound } from '../../utils/params.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { dueFields } from './due-dates.js'
import { createSubtasksRouter } from './subtasks.routes.js'
import { taskOrderBy, taskWhere } from './task-filters.js'
import { taskSelect, toTaskView } from './task.view.js'
import { CreateTaskSchema, TaskListQuerySchema, UpdateTaskSchema } from './tasks.schemas.js'

/** A category id from a client must name one of the person's own categories. */
async function assertOwnCategory(userId: string, categoryId: string | null | undefined) {
  if (categoryId === null || categoryId === undefined) return
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true },
  })
  if (!category) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Some fields need fixing before this can be saved.',
      {
        categoryId: ['Choose one of your categories.'],
      },
    )
  }
}

export function createTasksRouter(): Router {
  const router = Router()
  router.use(requireAuth)
  router.use('/:taskId/subtasks', createSubtasksRouter())

  router.get('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const query = TaskListQuerySchema.parse(req.query)
    const now = new Date()

    const where = taskWhere(userId, query, timeZone, now)
    const [tasks, total] = await prisma.$transaction([
      prisma.task.findMany({
        where,
        orderBy: taskOrderBy(query),
        skip: query.offset,
        take: query.limit,
        select: taskSelect,
      }),
      prisma.task.count({ where }),
    ])

    res.json({
      tasks: tasks.map((task) => toTaskView(task, timeZone, now)),
      total,
      limit: query.limit,
      offset: query.offset,
    })
  })

  router.post('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const input = CreateTaskSchema.parse(req.body)
    await assertOwnCategory(userId, input.categoryId)
    const now = new Date()

    const task = await prisma.task.create({
      data: {
        userId,
        title: input.title,
        description: input.description || null,
        status: input.status,
        priority: input.priority,
        categoryId: input.categoryId ?? null,
        ...dueFields(input.due, timeZone),
        completedAt: input.status === 'completed' ? now : null,
        subtasks: {
          create: input.subtasks.map((subtask, position) => ({ ...subtask, position })),
        },
      },
      select: taskSelect,
    })
    res.status(201).json({ task: toTaskView(task, timeZone, now) })
  })

  router.get('/:id', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const id = idParam(req.params.id, 'task')

    const task = await prisma.task.findFirst({ where: { id, userId }, select: taskSelect })
    if (!task) throw notFound('task')
    res.json({ task: toTaskView(task, timeZone, new Date()) })
  })

  router.patch('/:id', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const id = idParam(req.params.id, 'task')
    const input = UpdateTaskSchema.parse(req.body)

    const current = await prisma.task.findFirst({
      where: { id, userId },
      select: { status: true, archivedAt: true },
    })
    if (!current) throw notFound('task')
    await assertOwnCategory(userId, input.categoryId)
    const now = new Date()

    const data: Prisma.TaskUncheckedUpdateInput = { ...dueFields(input.due, timeZone) }
    if (input.title !== undefined) data.title = input.title
    if (input.description !== undefined) data.description = input.description || null
    if (input.priority !== undefined) data.priority = input.priority
    if (input.categoryId !== undefined) data.categoryId = input.categoryId
    // Status rule: completedAt is set when a task becomes completed and cleared when it
    // is reopened, so "completed in a period" analytics stay true.
    if (input.status !== undefined && input.status !== current.status) {
      data.status = input.status
      data.completedAt = input.status === 'completed' ? now : null
    }
    if (input.archived !== undefined) {
      data.archivedAt = input.archived ? (current.archivedAt ?? now) : null
    }

    const task = await prisma.task
      .update({ where: { id, userId }, data, select: taskSelect })
      .catch(rethrowAs({ notFound: () => notFound('task') }))
    res.json({ task: toTaskView(task, timeZone, now) })
  })

  // Deletes the task and its subtasks for good; archiving is the undoable option.
  router.delete('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'task')

    const { count } = await prisma.task.deleteMany({ where: { id, userId } })
    if (count === 0) throw notFound('task')
    res.status(204).end()
  })

  return router
}
