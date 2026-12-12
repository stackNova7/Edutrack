import { Router } from 'express'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { rethrowAs } from '../../lib/prisma-errors.js'
import { invalidFields } from '../../utils/app-error.js'
import { dueFields } from '../../utils/due.js'
import { idParam, notFound } from '../../utils/params.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { academicOrderBy, academicWhere } from './academic-filters.js'
import { academicItemSelect, toAcademicItemView } from './academic-item.view.js'
import {
  AcademicListQuerySchema,
  CreateAcademicItemSchema,
  UpdateAcademicItemSchema,
} from './academic-items.schemas.js'
import { changeStatus, NEW_ITEM, statusFitsType } from './academic-status.js'

/** A subject id from a client must name one of the person's own subjects. */
async function assertOwnSubject(userId: string, subjectId: string | null | undefined) {
  if (subjectId === null || subjectId === undefined) return
  const subject = await prisma.subject.findFirst({
    where: { id: subjectId, userId },
    select: { id: true },
  })
  if (!subject) throw invalidFields({ subjectId: ['Choose one of your subjects.'] })
}

const examSubmitted = () =>
  invalidFields({ status: ["An exam can't be submitted. Use completed instead."] })

const linkRows = (links: { title?: string | null | undefined; url: string }[]) =>
  links.map(({ title, url }, position) => ({ title: title || null, url, position }))

export function createAcademicItemsRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const query = AcademicListQuerySchema.parse(req.query)
    const now = new Date()

    const where = academicWhere(userId, query, timeZone, now)
    const [items, total] = await prisma.$transaction([
      prisma.academicItem.findMany({
        where,
        orderBy: academicOrderBy(query),
        skip: query.offset,
        take: query.limit,
        select: academicItemSelect,
      }),
      prisma.academicItem.count({ where }),
    ])

    res.json({
      items: items.map((item) => toAcademicItemView(item, timeZone, now)),
      total,
      limit: query.limit,
      offset: query.offset,
    })
  })

  router.post('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const input = CreateAcademicItemSchema.parse(req.body)
    if (!statusFitsType(input.type, input.status)) throw examSubmitted()
    await assertOwnSubject(userId, input.subjectId)
    const now = new Date()

    const item = await prisma.academicItem.create({
      data: {
        userId,
        type: input.type,
        title: input.title,
        subjectId: input.subjectId ?? null,
        instructions: input.instructions || null,
        notes: input.notes || null,
        ...changeStatus(NEW_ITEM, input.status, now),
        ...dueFields(input.due, timeZone),
        links: { create: linkRows(input.links) },
      },
      select: academicItemSelect,
    })
    res.status(201).json({ item: toAcademicItemView(item, timeZone, now) })
  })

  router.get('/:id', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const id = idParam(req.params.id, 'academic item')

    const item = await prisma.academicItem.findFirst({
      where: { id, userId },
      select: academicItemSelect,
    })
    if (!item) throw notFound('academic item')
    res.json({ item: toAcademicItemView(item, timeZone, new Date()) })
  })

  router.patch('/:id', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const id = idParam(req.params.id, 'academic item')
    const input = UpdateAcademicItemSchema.parse(req.body)

    const current = await prisma.academicItem.findFirst({
      where: { id, userId },
      select: { type: true, status: true, submittedAt: true, completedAt: true },
    })
    if (!current) throw notFound('academic item')
    const { type, ...currentStatus } = current
    if (!statusFitsType(input.type ?? type, input.status ?? current.status)) throw examSubmitted()
    await assertOwnSubject(userId, input.subjectId)
    const now = new Date()

    const data: Prisma.AcademicItemUncheckedUpdateInput = { ...dueFields(input.due, timeZone) }
    if (input.type !== undefined) data.type = input.type
    if (input.title !== undefined) data.title = input.title
    if (input.subjectId !== undefined) data.subjectId = input.subjectId
    if (input.instructions !== undefined) data.instructions = input.instructions || null
    if (input.notes !== undefined) data.notes = input.notes || null
    if (input.status !== undefined) {
      Object.assign(data, changeStatus(currentStatus, input.status, now))
    }
    if (input.links !== undefined) {
      data.links = { deleteMany: {}, create: linkRows(input.links) }
    }

    const item = await prisma.academicItem
      .update({ where: { id, userId }, data, select: academicItemSelect })
      .catch(rethrowAs({ notFound: () => notFound('academic item') }))
    res.json({ item: toAcademicItemView(item, timeZone, now) })
  })

  router.delete('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'academic item')

    const { count } = await prisma.academicItem.deleteMany({ where: { id, userId } })
    if (count === 0) throw notFound('academic item')
    res.status(204).end()
  })

  return router
}
