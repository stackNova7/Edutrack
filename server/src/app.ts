import cors from 'cors'
import express, { type Express, type Request } from 'express'
import helmet from 'helmet'
import type { IncomingMessage } from 'node:http'
import { pinoHttp } from 'pino-http'
import { env } from './config/env.js'
import { logger } from './lib/logger.js'
import { errorHandler, notFound } from './middleware/error-handler.js'
import { healthRouter } from './modules/health/health.routes.js'

// Mounted routers shorten req.url ("/api/health" becomes "/"); log the full path.
const fullUrl = (req: IncomingMessage) => (req as Request).originalUrl ?? req.url

/** Builds the Express app without listening, so tests can drive it directly. */
export function createApp(): Express {
  const app = express()

  app.use(helmet())
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }))
  app.use(
    pinoHttp({
      logger,
      customSuccessMessage: (req, res, ms) =>
        `${req.method} ${fullUrl(req)} ${res.statusCode} in ${Math.round(ms)}ms`,
      customErrorMessage: (req, res, err) =>
        `${req.method} ${fullUrl(req)} ${res.statusCode}: ${err.message}`,
      // One line per request while developing; full request details in production JSON.
      ...(env.NODE_ENV === 'development' && {
        serializers: { req: () => undefined, res: () => undefined },
      }),
    }),
  )
  app.use(express.json({ limit: '100kb' }))

  app.use('/api/health', healthRouter)

  app.use(notFound)
  app.use(errorHandler)

  return app
}
