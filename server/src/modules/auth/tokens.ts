import { createHash, randomBytes } from 'node:crypto'
import { SignJWT, errors, jwtVerify } from 'jose'
import { env } from '../../config/env.js'

/** Access tokens are short-lived; the client renews them through /api/auth/refresh. */
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60
/** A session signs out after this many days without use... */
export const SESSION_IDLE_DAYS = 30
/** ...and after this many days in total, however often it is used. */
export const SESSION_MAX_DAYS = 90
/**
 * How long a just-replaced refresh token still works. Two tabs refreshing at the same moment
 * both present the old token; the slower one gets a new access token instead of a sign-out.
 */
export const REFRESH_GRACE_MS = 30_000

const secret = new TextEncoder().encode(env.JWT_SECRET)
const ISSUER = 'edutrack'
const AUDIENCE = 'edutrack-api'

export interface AccessClaims {
  userId: string
  sessionId: string
}

export function signAccessToken({ userId, sessionId }: AccessClaims): Promise<string> {
  return new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(secret)
}

/** The token's claims, or null when it is expired, altered, signed elsewhere or malformed. */
export async function verifyAccessToken(token: string): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ['HS256'],
    })
    if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string') return null
    return { userId: payload.sub, sessionId: payload.sid }
  } catch (error) {
    if (error instanceof errors.JOSEError) return null
    throw error
  }
}

/** 256 random bits. Only its hash is stored, so a database leak can't be replayed as logins. */
export function newRefreshToken(): string {
  return randomBytes(32).toString('base64url')
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('base64url')
}
