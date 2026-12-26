import compression from 'compression'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express, { type Express, type Request } from 'express'
import type { IncomingMessage } from 'node:http'
import { pinoHttp } from 'pino-http'
import { env } from './config/env.js'
import { logger } from './lib/logger.js'
import { type Mailer, mailerFromEnv } from './lib/mailer.js'
import { errorHandler, notFound } from './middleware/error-handler.js'
import { originCheck } from './middleware/origin-check.js'
import { securityHeaders } from './middleware/security-headers.js'
import { site } from './middleware/site.js'
import { createAcademicItemsRouter } from './modules/academics/academic-items.routes.js'
import { createSubjectsRouter } from './modules/academics/subjects.routes.js'
import { type AiService, aiServiceFromEnv } from './modules/assistant/ai-service.js'
import { createAssistantRouter } from './modules/assistant/assistant.routes.js'
import { createAuthRouter } from './modules/auth/auth.routes.js'
import { createRateLimiters } from './modules/auth/rate-limits.js'
import { createCalendarRouter } from './modules/calendar/calendar.routes.js'
import { createCategoriesRouter } from './modules/categories/categories.routes.js'
import { createAnalyticsRouter } from './modules/analytics/analytics.routes.js'
import { createDashboardRouter } from './modules/dashboard/dashboard.routes.js'
import { createReviewsRouter } from './modules/reviews/reviews.routes.js'
import { createGoalsRouter } from './modules/goals/goals.routes.js'
import { createSemestersRouter } from './modules/goals/semesters.routes.js'
import { createHabitsRouter } from './modules/habits/habits.routes.js'
import { createNotificationsRouter } from './modules/notifications/notifications.routes.js'
import { createTimeRouter } from './modules/time/time.routes.js'
import { healthRouter } from './modules/health/health.routes.js'
import { createScheduleRouter } from './modules/schedule/schedule.routes.js'
import { createTasksRouter } from './modules/tasks/tasks.routes.js'
import { createMeRouter } from './modules/users/me.routes.js'

// Mounted routers shorten req.url ("/api/health" becomes "/"); log the full path.
const fullUrl = (req: IncomingMessage) => (req as Request).originalUrl ?? req.url

export interface AppOptions {
  /** On by default. Tests that sign up many accounts turn it off. */
  rateLimits?: boolean
  /** The AI service behind the assistant; null for none. Tests pass a stand-in. */
  ai?: AiService | null
  /** What sends emails; null for nothing. Tests pass a stand-in. */
  mailer?: Mailer | null
  /** The folder with the built client, to serve the site as well as the API. */
  clientFolder?: string | undefined
}

/** Builds the Express app without listening, so tests can drive it directly. */
export function createApp({
  rateLimits = true,
  ai = aiServiceFromEnv(),
  mailer = mailerFromEnv(),
  clientFolder = env.CLIENT_DIST,
}: AppOptions = {}): Express {
  const app = express()
  app.set('trust proxy', env.TRUST_PROXY)

  app.use(securityHeaders)
  app.use(compression())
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
  if (clientFolder) app.use(site(clientFolder))
  app.use(originCheck(env.CLIENT_ORIGIN))
  app.use(cookieParser())
  // API answers are personal; no browser or proxy should keep a copy.
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  const limits = createRateLimiters({ enabled: rateLimits })
  app.use('/api/health', healthRouter)
  app.use('/api', limits.everything)
  app.use(express.json({ limit: '100kb' }))
  app.use('/api/auth', createAuthRouter(limits, mailer))
  app.use('/api/me', createMeRouter(limits))
  app.use('/api/categories', createCategoriesRouter())
  app.use('/api/tasks', createTasksRouter())
  app.use('/api/subjects', createSubjectsRouter())
  app.use('/api/academic-items', createAcademicItemsRouter())
  app.use('/api/calendar', createCalendarRouter())
  app.use('/api/schedule', createScheduleRouter())
  app.use('/api/habits', createHabitsRouter())
  app.use('/api/time-entries', createTimeRouter())
  app.use('/api/semesters', createSemestersRouter())
  app.use('/api/goals', createGoalsRouter())
  app.use('/api/dashboard', createDashboardRouter())
  app.use('/api/analytics', createAnalyticsRouter())
  app.use('/api/reviews', createReviewsRouter())
  app.use('/api/notifications', createNotificationsRouter())
  app.use('/api/assistant', createAssistantRouter(ai))

  app.use(notFound)
  app.use(errorHandler)

  return app
}
