import type { RequestHandler } from 'express'
import { AppError } from '../utils/app-error.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Cross-site request forgery guard, on top of SameSite cookies: a request that changes
 * data must come from the EduTrack client. Browsers always send Origin (or at least
 * Sec-Fetch-Site) on such requests; tools like curl send neither, but they carry no
 * browser cookies to abuse, so they pass.
 */
export function originCheck(allowedOrigin: string): RequestHandler {
  const allowed = new URL(allowedOrigin).origin

  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) return next()

    const origin = req.get('origin')
    const crossSite =
      origin !== undefined ? origin !== allowed : req.get('sec-fetch-site') === 'cross-site'

    if (crossSite) {
      return next(
        new AppError(403, 'FORBIDDEN_ORIGIN', 'This request came from a site that is not allowed.'),
      )
    }
    next()
  }
}
