import type { CookieOptions, Request, Response } from 'express'
import { env } from '../../config/env.js'
import { ACCESS_TOKEN_TTL_SECONDS } from './tokens.js'

export const ACCESS_COOKIE = 'edutrack_access'
export const REFRESH_COOKIE = 'edutrack_refresh'

// HTTP-only so page scripts can't read them; SameSite=Strict so other sites can't send them.
// The client and API share a site (the Vite proxy locally, one domain when deployed).
const base: CookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: env.NODE_ENV === 'production',
}
const accessCookie: CookieOptions = { ...base, path: '/api' }
// The refresh token only ever travels to the endpoints that use it.
const refreshCookie: CookieOptions = { ...base, path: '/api/auth' }

export function setAccessCookie(res: Response, token: string): void {
  res.cookie(ACCESS_COOKIE, token, { ...accessCookie, maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000 })
}

export function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE, token, { ...refreshCookie, expires: expiresAt })
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, accessCookie)
  res.clearCookie(REFRESH_COOKIE, refreshCookie)
}

export function readCookie(req: Request, name: string): string | undefined {
  const value: unknown = (req.cookies as Record<string, unknown> | undefined)?.[name]
  return typeof value === 'string' && value !== '' ? value : undefined
}
