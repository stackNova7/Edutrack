import { Router } from 'express'
import type { Mailer } from '../../lib/mailer.js'
import { prisma } from '../../lib/prisma.js'
import { isUniqueViolation } from '../../lib/prisma-errors.js'
import { publicUserSelect, toPublicUser } from '../users/user.view.js'
import {
  ForgotPasswordSchema,
  ResetPasswordSchema,
  SignInSchema,
  SignUpSchema,
} from './auth.schemas.js'
import { REFRESH_COOKIE, clearAuthCookies, readCookie } from './cookies.js'
import { emailTaken, invalidCredentials, resetLinkEnded, unauthenticated } from './errors.js'
import {
  hashPassword,
  passwordNeedsRehash,
  spendPasswordCheck,
  verifyPassword,
} from './password.js'
import { resetPassword, sendPasswordReset } from './password-reset.js'
import type { RateLimiters } from './rate-limits.js'
import { endSession, refreshSession, startSession } from './sessions.js'

export function createAuthRouter(limits: RateLimiters, mailer: Mailer | null): Router {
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

  /** Whether a forgotten password can be replaced by email here. */
  router.get('/password-reset', (_req, res) => {
    res.json({ available: mailer !== null })
  })

  if (mailer) {
    router.post('/forgot-password', limits.resetPerIp, limits.resetPerEmail, (req, res) => {
      const { email } = ForgotPasswordSchema.parse(req.body)
      // Answered before looking, so neither the answer nor its timing says who has an account.
      res.status(204).end()
      sendPasswordReset(mailer, email, new Date()).catch((err: unknown) => {
        req.log.error({ err }, 'A password reset email could not be sent')
      })
    })

    router.post('/reset-password', limits.signInPerIp, async (req, res) => {
      const { token, password } = ResetPasswordSchema.parse(req.body)
      const email = await resetPassword(token, password, new Date())
      if (email === null) throw resetLinkEnded()
      // Wrong guesses from before shouldn't keep them out now.
      limits.forgetFailedSignIns(email)
      clearAuthCookies(res)
      res.status(204).end()
    })
  }

  // Works without a valid session too, so a half-signed-out browser can always finish.
  router.post('/signout', async (req, res) => {
    await endSession(req)
    clearAuthCookies(res)
    res.status(204).end()
  })

  return router
}
