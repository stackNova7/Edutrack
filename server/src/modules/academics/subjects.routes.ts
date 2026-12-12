import { Router } from 'express'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { rethrowAs } from '../../lib/prisma-errors.js'
import { AppError } from '../../utils/app-error.js'
import { idParam, notFound } from '../../utils/params.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { OPEN_STATUSES } from './academic-status.js'
import { CreateSubjectSchema, UpdateSubjectSchema } from './subjects.schemas.js'

export const MAX_SUBJECTS = 100

const subjectSelect = {
  id: true,
  name: true,
  semester: true,
  courseLabel: true,
  _count: { select: { items: { where: { status: { in: OPEN_STATUSES } } } } },
} satisfies Prisma.SubjectSelect

type SubjectRow = Prisma.SubjectGetPayload<{ select: typeof subjectSelect }>

const toSubjectView = ({ _count, ...subject }: SubjectRow) => ({
  ...subject,
  openItemCount: _count.items,
})

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

/** A to Z whatever the case, with "Maths 2" before "Maths 10"; Postgres would do neither. */
export const bySubjectName = (a: { name: string }, b: { name: string }) =>
  collator.compare(a.name, b.name)

const subjectExists = () =>
  new AppError(409, 'SUBJECT_EXISTS', 'You already have a subject with this name.', {
    name: ['You already have a subject with this name.'],
  })

/** Like categories, subject names are unique per person regardless of case. */
async function nameTaken(userId: string, name: string, exceptId?: string): Promise<boolean> {
  const clash = await prisma.subject.findFirst({
    where: {
      userId,
      name: { equals: name, mode: 'insensitive' },
      ...(exceptId !== undefined ? { id: { not: exceptId } } : {}),
    },
    select: { id: true },
  })
  return clash !== null
}

export function createSubjectsRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const subjects = await prisma.subject.findMany({
      where: { userId: currentAuth(req).userId },
      select: subjectSelect,
    })
    res.json({ subjects: subjects.sort(bySubjectName).map(toSubjectView) })
  })

  router.post('/', async (req, res) => {
    const { userId } = currentAuth(req)
    const input = CreateSubjectSchema.parse(req.body)

    if ((await prisma.subject.count({ where: { userId } })) >= MAX_SUBJECTS) {
      throw new AppError(409, 'LIMIT_REACHED', `You can have up to ${MAX_SUBJECTS} subjects.`)
    }
    if (await nameTaken(userId, input.name)) throw subjectExists()

    const subject = await prisma.subject
      .create({
        data: {
          userId,
          name: input.name,
          semester: input.semester || null,
          courseLabel: input.courseLabel || null,
        },
        select: subjectSelect,
      })
      .catch(rethrowAs({ unique: subjectExists }))
    res.status(201).json({ subject: toSubjectView(subject) })
  })

  router.patch('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'subject')
    const input = UpdateSubjectSchema.parse(req.body)

    if (input.name !== undefined && (await nameTaken(userId, input.name, id))) {
      throw subjectExists()
    }
    const data: Prisma.SubjectUpdateInput = {}
    if (input.name !== undefined) data.name = input.name
    if (input.semester !== undefined) data.semester = input.semester || null
    if (input.courseLabel !== undefined) data.courseLabel = input.courseLabel || null

    const subject = await prisma.subject
      .update({ where: { id, userId }, data, select: subjectSelect })
      .catch(rethrowAs({ notFound: () => notFound('subject'), unique: subjectExists }))
    res.json({ subject: toSubjectView(subject) })
  })

  // The subject's coursework is kept, without a subject (ON DELETE SET NULL).
  router.delete('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'subject')

    const { count } = await prisma.subject.deleteMany({ where: { id, userId } })
    if (count === 0) throw notFound('subject')
    res.status(204).end()
  })

  return router
}
