import { Router } from 'express'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { rethrowAs } from '../../lib/prisma-errors.js'
import { dueFields } from '../../utils/due.js'
import { invalidFields } from '../../utils/app-error.js'
import { localDate } from '../../lib/time-zones.js'
import { idParam, notFound } from '../../utils/params.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { assertOwnCategory } from '../categories/own-category.js'
import { addNextTask, removeNextTask, repeatFields } from './repeat.js'
import { createSubtasksRouter } from './subtasks.routes.js'
import { taskOrderBy, taskWhere } from './task-filters.js'
import { taskSelect, toTaskView } from './task.view.js'
import {
  CreateTaskSchema,
  type RepeatInput,
  TaskListQuerySchema,
  UpdateTaskSchema,
} from './tasks.schemas.js'

/** A repeat counts on from the due date, so it needs one, and can't end before it. */
function checkRepeat(repeat: RepeatInput | null | undefined, dueDate: string | null) {
  if (!repeat) return
  if (dueDate === null) {
    throw invalidFields({ due: ['Pick a due date, so it’s clear when the next one is due.'] })
  }
  if (repeat.until && repeat.until < dueDate) {
    throw invalidFields({ repeat: ['Choose a last day on or after the due date.'] })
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
    checkRepeat(input.repeat, input.due?.date ?? null)
    await assertOwnCategory(userId, input.categoryId)
    const now = new Date()

    const { task, next } = await prisma.$transaction(async (tx) => {
      const task = await tx.task.create({
        data: {
          userId,
          title: input.title,
          description: input.description || null,
          status: input.status,
          priority: input.priority,
          categoryId: input.categoryId ?? null,
          ...dueFields(input.due, timeZone),
          ...repeatFields(input.repeat),
          completedAt: input.status === 'completed' ? now : null,
          subtasks: {
            create: input.subtasks.map((subtask, position) => ({ ...subtask, position })),
          },
        },
        select: taskSelect,
      })
      const next =
        input.status === 'completed' ? await addNextTask(tx, task.id, timeZone, now) : null
      return { task, next }
    })
    res.status(201).json({
      task: toTaskView(task, timeZone, now),
      next: next && toTaskView(next, timeZone, now),
    })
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

    const now = new Date()

    const { task, next } = await prisma.$transaction(async (tx) => {
      // Locked until the change is saved, so finishing a task twice at once adds one next task.
      await tx.$queryRaw`
        SELECT id FROM "Task" WHERE id = ${id}::uuid AND "userId" = ${userId}::uuid FOR UPDATE`
      const current = await tx.task.findFirst({
        where: { id, userId },
        select: { status: true, archivedAt: true, dueAt: true },
      })
      if (!current) throw notFound('task')
      await assertOwnCategory(userId, input.categoryId)
      const dueDate =
        input.due === undefined
          ? current.dueAt && localDate(current.dueAt, timeZone)
          : (input.due?.date ?? null)
      checkRepeat(input.repeat, dueDate)

      const data: Prisma.TaskUncheckedUpdateInput = {
        ...dueFields(input.due, timeZone),
        ...repeatFields(input.due === null ? null : input.repeat),
      }
      if (input.title !== undefined) data.title = input.title
      if (input.description !== undefined) data.description = input.description || null
      if (input.priority !== undefined) data.priority = input.priority
      if (input.categoryId !== undefined) data.categoryId = input.categoryId
      // Status rule: completedAt is set when a task becomes completed and cleared when it
      // is reopened, so "completed in a period" analytics stay true.
      const isFinished = input.status === 'completed' && current.status !== 'completed'
      const isReopened =
        input.status !== undefined && input.status !== 'completed' && current.status === 'completed'
      if (input.status !== undefined && input.status !== current.status) {
        data.status = input.status
        data.completedAt = input.status === 'completed' ? now : null
      }
      if (input.archived !== undefined) {
        data.archivedAt = input.archived ? (current.archivedAt ?? now) : null
      }

      if (isReopened) await removeNextTask(tx, id)
      const task = await tx.task
        .update({ where: { id, userId }, data, select: taskSelect })
        .catch(rethrowAs({ notFound: () => notFound('task') }))
      const next = isFinished ? await addNextTask(tx, id, timeZone, now) : null
      return { task, next }
    })
    res.json({
      task: toTaskView(task, timeZone, now),
      next: next && toTaskView(next, timeZone, now),
    })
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
