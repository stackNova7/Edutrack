import { Router } from 'express'
import { prisma } from '../../lib/prisma.js'
import { isUniqueViolation } from '../../lib/prisma-errors.js'
import { publicUserSelect, toPublicUser } from '../users/user.view.js'
import { SignInSchema, SignUpSchema } from './auth.schemas.js'
import { REFRESH_COOKIE, clearAuthCookies, readCookie } from './cookies.js'
import { emailTaken, invalidCredentials, unauthenticated } from './errors.js'
import {
  hashPassword,
  passwordNeedsRehash,
  spendPasswordCheck,
  verifyPassword,
} from './password.js'
import type { RateLimiters } from './rate-limits.js'
import { endSession, refreshSession, startSession } from './sessions.js'

export function createAuthRouter(limits: RateLimiters): Router {
  const router = Router()

  router.post('/signup', limits.signUp, async (req, res) => {
    const input = SignUpSchema.parse(req.body)

    const existing = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    })
    if (existing) throw emailTaken()

    const passwordHash = await hashPassword(input.password)
    const user = await prisma.user
      .create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          ...(input.timeZone !== undefined && { timeZone: input.timeZone }),
        },
        select: publicUserSelect,
      })
      .catch((error: unknown) => {
        throw isUniqueViolation(error) ? emailTaken() : error
      })

    await startSession(req, res, user.id)
    res.status(201).json({ user: toPublicUser(user) })
  })

  router.post('/signin', limits.signInPerIp, limits.signInPerEmail, async (req, res) => {
    const input = SignInSchema.parse(req.body)

    const user = await prisma.user.findUnique({
      where: { email: input.email },
      select: { ...publicUserSelect, passwordHash: true },
    })
    if (!user) {
      await spendPasswordCheck(input.password)
      throw invalidCredentials()
    }
    if (!(await verifyPassword(user.passwordHash, input.password))) throw invalidCredentials()

    if (passwordNeedsRehash(user.passwordHash)) {
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await hashPassword(input.password) },
      })
    }

    await startSession(req, res, user.id)
    res.json({ user: toPublicUser(user) })
  })

  router.post('/refresh', async (req, res) => {
    const token = readCookie(req, REFRESH_COOKIE)
    const userId = token ? await refreshSession(req, res, token) : null
    const user = userId
      ? await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect })
      : null
    if (!user) {
      clearAuthCookies(res)
      throw unauthenticated()
    }
    res.json({ user: toPublicUser(user) })
  })

  // Works without a valid session too, so a half-signed-out browser can always finish.
  router.post('/signout', async (req, res) => {
    await endSession(req)
    clearAuthCookies(res)
    res.status(204).end()
  })

  return router
}
