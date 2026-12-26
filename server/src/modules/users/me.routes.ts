import { Router } from 'express'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { rethrowAs } from '../../lib/prisma-errors.js'
import { AppError } from '../../utils/app-error.js'
import { bySubjectName } from '../academics/subjects.routes.js'
import { emailTaken, unauthenticated, wrongCurrentPassword } from '../auth/errors.js'
import { clearAuthCookies } from '../auth/cookies.js'
import { hashPassword, verifyPassword } from '../auth/password.js'
import type { RateLimiters } from '../auth/rate-limits.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { revokeSessions } from '../auth/sessions.js'
import { exportAccount } from './export.js'
import {
  ChangePasswordSchema,
  DeleteAccountSchema,
  OnboardingSchema,
  UpdateMeSchema,
} from './me.schemas.js'
import { moveDateOnlyDueDates } from './move-due-dates.js'
import { mergePreferences, readPreferences } from './preferences.js'
import { publicUserSelect, toPublicUser } from './user.view.js'

/** The starting set from the blueprint; people rename, recolour or add to them later. */
export const DEFAULT_CATEGORIES = [
  { name: 'College', color: '#2563eb' },
  { name: 'Personal', color: '#9333ea' },
  { name: 'Coding', color: '#059669' },
  { name: 'Exams', color: '#dc2626' },
  { name: 'Health/Routine', color: '#d97706' },
] as const

/** Someone changing their email is signed in already, so "sign in instead" wouldn't help. */
const emailInUse = () => emailTaken('Another account already uses this email.')

const categorySelect = { id: true, name: true, color: true, position: true } as const
const subjectSelect = { id: true, name: true, semester: true, courseLabel: true } as const

export function createMeRouter(limits: RateLimiters): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: currentAuth(req).userId },
      select: publicUserSelect,
    })
    if (!user) throw unauthenticated()
    res.json({ user: toPublicUser(user) })
  })

  router.patch('/', limits.passwordCheck, async (req, res) => {
    const { userId } = currentAuth(req)
    const input = UpdateMeSchema.parse(req.body)

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, passwordHash: true, preferences: true, timeZone: true },
    })
    if (!user) throw unauthenticated()

    const data: Prisma.UserUpdateInput = {}
    if (input.name !== undefined) data.name = input.name
    if (input.timeZone !== undefined) data.timeZone = input.timeZone
    if (input.preferences !== undefined) {
      data.preferences = mergePreferences(readPreferences(user.preferences), input.preferences)
    }
    if (input.email !== undefined && input.email !== user.email) {
      if (input.currentPassword === undefined) {
        throw wrongCurrentPassword('Enter your current password to change your email.')
      }
      if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
        throw wrongCurrentPassword()
      }
      const taken = await prisma.user.findUnique({
        where: { email: input.email },
        select: { id: true },
      })
      if (taken) throw emailInUse()
      data.email = input.email
    }

    const updated = await prisma
      .$transaction(async (tx) => {
        const row = await tx.user.update({ where: { id: userId }, data, select: publicUserSelect })
        // Links went to the old address, which may be someone else's by now.
        if (data.email !== undefined) await tx.passwordReset.deleteMany({ where: { userId } })
        if (input.timeZone !== undefined) {
          await moveDateOnlyDueDates(tx, userId, user.timeZone, input.timeZone)
        }
        return row
      })
      .catch(rethrowAs({ unique: emailInUse }))
    res.json({ user: toPublicUser(updated) })
  })

  router.post('/password', limits.passwordCheck, async (req, res) => {
    const { userId, sessionId } = currentAuth(req)
    const input = ChangePasswordSchema.parse(req.body)

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    })
    if (!user) throw unauthenticated()
    if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
      throw wrongCurrentPassword()
    }

    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(input.newPassword) },
    })
    // A link emailed earlier could undo this change.
    await prisma.passwordReset.deleteMany({ where: { userId } })
    // Every other device, including any signed in with the old password, is signed out.
    const otherSessionsEnded = await revokeSessions({ userId, id: { not: sessionId } })
    res.json({ otherSessionsEnded })
  })

  router.get('/export', limits.download, async (req, res) => {
    const data = await exportAccount(currentAuth(req).userId, new Date())
    if (!data) throw unauthenticated()
    res.json(data)
  })

  router.post('/delete', limits.passwordCheck, async (req, res) => {
    const { userId } = currentAuth(req)
    const input = DeleteAccountSchema.parse(req.body)

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    })
    if (!user) throw unauthenticated()
    if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
      throw wrongCurrentPassword()
    }

    // The database deletes everything else about them along with the account.
    await prisma.user.deleteMany({ where: { id: userId } })
    clearAuthCookies(res)
    res.status(204).end()
  })

  router.post('/onboarding', async (req, res) => {
    const { userId } = currentAuth(req)
    const input = OnboardingSchema.parse(req.body)
    const categories = input.categories ?? DEFAULT_CATEGORIES

    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.user.findUnique({
        where: { id: userId },
        select: { preferences: true, timeZone: true },
      })
      if (!current) throw unauthenticated()

      // The onboardedAt check runs under the row lock, so a double submit can't run setup twice.
      const { count } = await tx.user.updateMany({
        where: { id: userId, onboardedAt: null },
        data: {
          timeZone: input.timeZone,
          preferences: mergePreferences(
            readPreferences(current.preferences),
            input.preferences ?? {},
          ),
          onboardedAt: new Date(),
        },
      })
      if (count === 0) {
        throw new AppError(
          409,
          'ALREADY_ONBOARDED',
          'Setup is already finished. Change these in Settings instead.',
        )
      }
      await moveDateOnlyDueDates(tx, userId, current.timeZone, input.timeZone)

      await tx.category.createMany({
        data: categories.map((category, position) => ({ userId, ...category, position })),
        skipDuplicates: true,
      })
      await tx.subject.createMany({
        data: input.subjects.map((subject) => ({
          userId,
          name: subject.name,
          semester: subject.semester || null,
          courseLabel: subject.courseLabel || null,
        })),
        skipDuplicates: true,
      })

      return {
        user: await tx.user.findUniqueOrThrow({ where: { id: userId }, select: publicUserSelect }),
        categories: await tx.category.findMany({
          where: { userId },
          orderBy: { position: 'asc' },
          select: categorySelect,
        }),
        subjects: await tx.subject.findMany({
          where: { userId },
          select: subjectSelect,
        }),
      }
    })

    res.json({
      ...result,
      user: toPublicUser(result.user),
      subjects: result.subjects.sort(bySubjectName),
    })
  })

  return router
}
