import type { Request, RequestHandler } from 'express'
import { type AugmentedRequest, type Options, ipKeyGenerator, rateLimit } from 'express-rate-limit'
import { AppError } from '../../utils/app-error.js'

export interface RateLimiters {
  signUp: RequestHandler
  signInPerIp: RequestHandler
  signInPerEmail: RequestHandler
  /** Guesses at the current password on the settings screens. */
  passwordCheck: RequestHandler
  /** Copies of everything in an account, which read every table. */
  download: RequestHandler
}

const MINUTE = 60_000

const tooManyAttempts: Options['handler'] = (req, _res, next, options) => {
  const info = (req as AugmentedRequest)[options.requestPropertyName]
  const msLeft = info?.resetTime ? info.resetTime.getTime() - Date.now() : options.windowMs
  const minutes = Math.max(1, Math.ceil(msLeft / MINUTE))
  next(
    new AppError(
      429,
      'RATE_LIMITED',
      `Too many attempts. Please wait ${minutes} minute${minutes === 1 ? '' : 's'} and try again.`,
    ),
  )
}

const bodyField = (req: Request, field: string): unknown =>
  (req.body as Record<string, unknown> | undefined)?.[field]

const perPerson = (req: Request) => req.auth?.userId ?? ipKeyGenerator(req.ip ?? '')

const shared: Partial<Options> = {
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: tooManyAttempts,
}

/**
 * Counters live in this process's memory, created per app so each test starts clean.
 * Running more than one server instance would need a shared store such as Redis.
 */
export function createRateLimiters({ enabled }: { enabled: boolean }): RateLimiters {
  if (!enabled) {
    const pass: RequestHandler = (_req, _res, next) => next()
    return {
      signUp: pass,
      signInPerIp: pass,
      signInPerEmail: pass,
      passwordCheck: pass,
      download: pass,
    }
  }

  return {
    signUp: rateLimit({ ...shared, identifier: 'sign-up', windowMs: 60 * MINUTE, limit: 20 }),

    // Failed sign-ins only: a successful one doesn't count against anyone.
    signInPerIp: rateLimit({
      ...shared,
      identifier: 'sign-in-ip',
      windowMs: 15 * MINUTE,
      limit: 20,
      skipSuccessfulRequests: true,
    }),
    // Stops slow guessing at one account from many addresses.
    signInPerEmail: rateLimit({
      ...shared,
      identifier: 'sign-in-email',
      windowMs: 15 * MINUTE,
      limit: 10,
      skipSuccessfulRequests: true,
      skip: (req) => typeof bodyField(req, 'email') !== 'string',
      keyGenerator: (req) => String(bodyField(req, 'email')).trim().toLowerCase(),
    }),

    passwordCheck: rateLimit({
      ...shared,
      identifier: 'password-check',
      windowMs: 15 * MINUTE,
      limit: 10,
      skipSuccessfulRequests: true,
      skip: (req) => bodyField(req, 'currentPassword') === undefined,
      keyGenerator: perPerson,
    }),

    download: rateLimit({
      ...shared,
      identifier: 'download',
      windowMs: 15 * MINUTE,
      limit: 10,
      keyGenerator: perPerson,
    }),
  }
}
