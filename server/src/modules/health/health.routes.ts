import { Router } from 'express'
import { prisma } from '../../lib/prisma.js'

export const healthRouter = Router()

// Used by the hosting platform and by monitoring: 200 when the API can reach Postgres.
healthRouter.get('/', async (req, res) => {
  const started = performance.now()
  let database: 'up' | 'down' = 'up'

  try {
    await prisma.$queryRaw`SELECT 1`
  } catch (err) {
    database = 'down'
    req.log.warn({ err }, 'Health check could not reach the database')
  }

  res.status(database === 'up' ? 200 : 503).json({
    status: database === 'up' ? 'ok' : 'degraded',
    database,
    uptimeSeconds: Math.round(process.uptime()),
    responseMs: Math.round(performance.now() - started),
  })
})
