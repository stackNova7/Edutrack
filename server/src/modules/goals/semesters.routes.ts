import { Router } from 'express'
import { prisma } from '../../lib/prisma.js'
import { rethrowAs } from '../../lib/prisma-errors.js'
import { fromDate, toDate } from '../../lib/time-zones.js'
import { AppError, invalidFields } from '../../utils/app-error.js'
import { idParam, notFound } from '../../utils/params.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { semesterSelect, semesterView } from './goal.view.js'
import {
  CreateSemesterSchema,
  MAX_SEMESTERS,
  semesterDateErrors,
  UpdateSemesterSchema,
} from './goals.schemas.js'

const semesterNotFound = () => notFound('semester')
const nameTaken = () => invalidFields({ name: ['You already have a semester with this name.'] })

const withGoalCount = { ...semesterSelect, _count: { select: { goals: true } } }

const listed = ({
  _count,
  ...semester
}: { _count: { goals: number } } & Parameters<typeof semesterView>[0]) => ({
  ...semesterView(semester),
  goalCount: _count.goals,
})

export function createSemestersRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const { userId } = currentAuth(req)
    const rows = await prisma.semester.findMany({
      where: { userId },
      orderBy: [{ startsOn: 'asc' }, { id: 'asc' }],
      select: withGoalCount,
    })
    res.json({ semesters: rows.map(listed) })
  })

  router.post('/', async (req, res) => {
    const { userId } = currentAuth(req)
    const { name, startsOn, endsOn } = CreateSemesterSchema.parse(req.body)
    if ((await prisma.semester.count({ where: { userId } })) >= MAX_SEMESTERS) {
      throw new AppError(409, 'LIMIT_REACHED', `You can have up to ${MAX_SEMESTERS} semesters.`)
    }
    const semester = await prisma.semester
      .create({
        data: { userId, name, startsOn: toDate(startsOn), endsOn: toDate(endsOn) },
        select: withGoalCount,
      })
      .catch(rethrowAs({ unique: nameTaken }))
    res.status(201).json({ semester: listed(semester) })
  })

  router.patch('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'semester')
    const changes = UpdateSemesterSchema.parse(req.body)
    const saved = await prisma.semester.findFirst({ where: { id, userId }, select: semesterSelect })
    if (!saved) throw semesterNotFound()
    const dates = {
      startsOn: changes.startsOn ?? fromDate(saved.startsOn),
      endsOn: changes.endsOn ?? fromDate(saved.endsOn),
    }
    const errors = semesterDateErrors(dates)
    if (errors) throw invalidFields(errors)
    const semester = await prisma.semester
      .update({
        where: { id, userId },
        data: {
          name: changes.name,
          startsOn: toDate(dates.startsOn),
          endsOn: toDate(dates.endsOn),
        },
        select: withGoalCount,
      })
      .catch(rethrowAs({ notFound: semesterNotFound, unique: nameTaken }))
    res.json({ semester: listed(semester) })
  })

  // Goals are never deleted along with a semester: they have to move or be deleted first.
  router.delete('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'semester')
    const goals = await prisma.goal.count({ where: { semesterId: id, userId } })
    if (goals > 0) {
      const them = goals === 1 ? 'its goal' : `its ${goals} goals`
      throw new AppError(
        409,
        'IN_USE',
        `Move ${them} to another month or semester first, or delete ${goals === 1 ? 'it' : 'them'}.`,
      )
    }
    const { count } = await prisma.semester.deleteMany({ where: { id, userId } })
    if (count === 0) throw semesterNotFound()
    res.status(204).end()
  })

  return router
}
