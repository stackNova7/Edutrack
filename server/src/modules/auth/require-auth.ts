import type { Request, RequestHandler } from 'express'
import { prisma } from '../../lib/prisma.js'
import { ACCESS_COOKIE, readCookie } from './cookies.js'
import { unauthenticated } from './errors.js'
import { type AccessClaims, verifyAccessToken } from './tokens.js'

export interface AuthContext extends AccessClaims {
  /** The person's IANA time zone: what "today" and due dates mean for them. */
  timeZone: string
}

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by requireAuth: who is signed in, on which session. */
    auth?: AuthContext
  }
}

/**
 * Lets the request through only with a valid access token whose session is still live.
 * Checking the session (one primary-key lookup) means signing out or changing the
 * password takes effect at once, not when the 15-minute token runs out. The same query
 * brings the person's time zone, which most features need.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = readCookie(req, ACCESS_COOKIE)
  const claims = token ? await verifyAccessToken(token) : null
  if (!claims) throw unauthenticated()

  const session = await prisma.session.findUnique({
    where: { id: claims.sessionId },
    select: {
      userId: true,
      revokedAt: true,
      expiresAt: true,
      user: { select: { timeZone: true } },
    },
  })
  const live =
    session !== null &&
    session.userId === claims.userId &&
    session.revokedAt === null &&
    session.expiresAt > new Date()
  if (!live) throw unauthenticated()

  req.auth = { ...claims, timeZone: session.user.timeZone }
  next()
}

/** The signed-in user of a request that went through requireAuth. */
export function currentAuth(req: Request): AuthContext {
  if (!req.auth) throw new Error('currentAuth() used on a route without requireAuth')
  return req.auth
}
