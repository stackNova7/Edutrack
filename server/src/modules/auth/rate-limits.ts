import type { Request, RequestHandler } from 'express'
import { type AugmentedRequest, type Options, ipKeyGenerator, rateLimit } from 'express-rate-limit'
import { AppError } from '../../utils/app-error.js'

export interface RateLimiters {
  /** Every request, so one address can't keep the server busy. */
  everything: RequestHandler
  signUp: RequestHandler
  signInPerIp: RequestHandler
  signInPerEmail: RequestHandler
  /** Emails with a link for a new password, so nobody's inbox can be flooded. */
  resetPerIp: RequestHandler
  resetPerEmail: RequestHandler
  /** Lets someone sign in at once after they chose a new password. */
  forgetFailedSignIns: (email: string) => void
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

/** Counts by the address in the request; one without any is refused by its schema anyway. */
const perEmail: Partial<Options> = {
  skip: (req) => typeof bodyField(req, 'email') !== 'string',
  keyGenerator: (req) => String(bodyField(req, 'email')).trim().toLowerCase(),
}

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
      everything: pass,
      signUp: pass,
      signInPerIp: pass,
      signInPerEmail: pass,
      resetPerIp: pass,
      resetPerEmail: pass,
      forgetFailedSignIns: () => undefined,
      passwordCheck: pass,
      download: pass,
    }
  }

  // Stops slow guessing at one account from many addresses.
  const signInPerEmail = rateLimit({
    ...shared,
    ...perEmail,
    identifier: 'sign-in-email',
    windowMs: 15 * MINUTE,
    limit: 10,
    skipSuccessfulRequests: true,
  })

  return {
    // High, because a whole school can share one address.
    everything: rateLimit({
      ...shared,
      identifier: 'everything',
      windowMs: MINUTE,
      limit: 1000,
    }),

    signUp: rateLimit({ ...shared, identifier: 'sign-up', windowMs: 60 * MINUTE, limit: 20 }),

    // Failed sign-ins only: a successful one doesn't count against anyone.
    signInPerIp: rateLimit({
      ...shared,
      identifier: 'sign-in-ip',
      windowMs: 15 * MINUTE,
      limit: 20,
      skipSuccessfulRequests: true,
    }),
    signInPerEmail,
    forgetFailedSignIns: (email) => void signInPerEmail.resetKey(email),

    // An address without an account is counted as well, so the limit doesn't give it away.
    resetPerIp: rateLimit({ ...shared, identifier: 'reset-ip', windowMs: 60 * MINUTE, limit: 20 }),
    resetPerEmail: rateLimit({
      ...shared,
      ...perEmail,
      identifier: 'reset-email',
      windowMs: 60 * MINUTE,
      limit: 3,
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
