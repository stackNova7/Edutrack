import type { Request, Response } from 'express'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  readCookie,
  setAccessCookie,
  setRefreshCookie,
} from './cookies.js'
import {
  REFRESH_GRACE_MS,
  SESSION_IDLE_DAYS,
  SESSION_MAX_DAYS,
  hashRefreshToken,
  newRefreshToken,
  signAccessToken,
  verifyAccessToken,
} from './tokens.js'

const DAY_MS = 24 * 60 * 60 * 1000

function expiryFor(now: Date, createdAt: Date): Date {
  return new Date(
    Math.min(
      now.getTime() + SESSION_IDLE_DAYS * DAY_MS,
      createdAt.getTime() + SESSION_MAX_DAYS * DAY_MS,
    ),
  )
}

/** Signs a user in on this device: stores a new session and sets both cookies. */
export async function startSession(req: Request, res: Response, userId: string): Promise<void> {
  const now = new Date()
  const refreshToken = newRefreshToken()

  // Housekeeping: sessions past their expiry can never be used again.
  await prisma.session.deleteMany({ where: { userId, expiresAt: { lt: now } } })

  const session = await prisma.session.create({
    data: {
      userId,
      refreshTokenHash: hashRefreshToken(refreshToken),
      expiresAt: expiryFor(now, now),
      createdAt: now,
      lastUsedAt: now,
      userAgent: req.get('user-agent')?.slice(0, 255) ?? null,
    },
    select: { id: true, expiresAt: true },
  })

  setAccessCookie(res, await signAccessToken({ userId, sessionId: session.id }))
  setRefreshCookie(res, refreshToken, session.expiresAt)
}

/**
 * Trades a refresh token for fresh cookies and returns the user id, or null when the
 * person has to sign in again. Every refresh replaces the token; if a replaced token
 * turns up again after the grace period, someone copied it, so the session is ended.
 */
export async function refreshSession(
  req: Request,
  res: Response,
  token: string,
): Promise<string | null> {
  const now = new Date()
  const tokenHash = hashRefreshToken(token)
  const session = await prisma.session.findFirst({
    where: { OR: [{ refreshTokenHash: tokenHash }, { previousTokenHash: tokenHash }] },
    select: {
      id: true,
      userId: true,
      refreshTokenHash: true,
      rotatedAt: true,
      expiresAt: true,
      revokedAt: true,
      createdAt: true,
    },
  })
  if (!session || session.revokedAt || session.expiresAt <= now) return null

  const claims = { userId: session.userId, sessionId: session.id }

  if (session.refreshTokenHash !== tokenHash) {
    const withinGrace =
      session.rotatedAt !== null && now.getTime() - session.rotatedAt.getTime() <= REFRESH_GRACE_MS
    if (withinGrace) {
      setAccessCookie(res, await signAccessToken(claims))
      return session.userId
    }
    await revokeSessions({ id: session.id })
    req.log.warn(claims, 'A replaced refresh token was used again; the session was ended')
    return null
  }

  const nextToken = newRefreshToken()
  const expiresAt = expiryFor(now, session.createdAt)
  // Matching on the old hash makes the swap atomic: of two parallel refreshes, one wins.
  const { count } = await prisma.session.updateMany({
    where: { id: session.id, refreshTokenHash: tokenHash, revokedAt: null },
    data: {
      refreshTokenHash: hashRefreshToken(nextToken),
      previousTokenHash: tokenHash,
      rotatedAt: now,
      lastUsedAt: now,
      expiresAt,
    },
  })

  setAccessCookie(res, await signAccessToken(claims))
  // When count is 0 the parallel request won and has already set the new refresh cookie.
  if (count === 1) setRefreshCookie(res, nextToken, expiresAt)
  return session.userId
}

/** Ends the session behind this request's cookies, whichever of them are still present. */
export async function endSession(req: Request): Promise<void> {
  const matches: Prisma.SessionWhereInput[] = []

  const refreshToken = readCookie(req, REFRESH_COOKIE)
  if (refreshToken) {
    const tokenHash = hashRefreshToken(refreshToken)
    matches.push({ refreshTokenHash: tokenHash }, { previousTokenHash: tokenHash })
  }
  const accessToken = readCookie(req, ACCESS_COOKIE)
  const claims = accessToken ? await verifyAccessToken(accessToken) : null
  if (claims) matches.push({ id: claims.sessionId, userId: claims.userId })

  if (matches.length > 0) await revokeSessions({ OR: matches })
}

export async function revokeSessions(where: Prisma.SessionWhereInput): Promise<number> {
  const { count } = await prisma.session.updateMany({
    where: { AND: [where, { revokedAt: null }] },
    data: { revokedAt: new Date() },
  })
  return count
}
