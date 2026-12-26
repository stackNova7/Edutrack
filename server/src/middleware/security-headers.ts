import type { RequestHandler } from 'express'
import helmet from 'helmet'

/** Headers for the site's pages and the API alike. */
export const securityHeaders: RequestHandler[] = [
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      // Everything comes from the site itself, so a script or address slipped into a page is
      // refused. The browser tests fail when a page needs something this doesn't allow.
      directives: {
        defaultSrc: ["'self'"],
        // The dialogs and the messages at the edge of the screen add their styles while running.
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
  }),
  (_req, res, next) => {
    res.set('Permissions-Policy', 'camera=(), geolocation=(), microphone=()')
    next()
  },
]
