import { createApp } from './app.js'
import { env } from './config/env.js'
import { logger } from './lib/logger.js'
import { prisma } from './lib/prisma.js'

const app = createApp()

const server = app.listen(env.PORT, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'The API could not start')
    process.exit(1)
  }
  logger.info(`API ready on http://localhost:${env.PORT}`)
})

let shuttingDown = false

function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) return
  shuttingDown = true
  logger.info(`${signal} received, closing connections`)

  server.close((closeError) => {
    void prisma.$disconnect().finally(() => process.exit(closeError ? 1 : 0))
  })
  // Don't hang forever on a stuck connection.
  setTimeout(() => process.exit(1), 10_000).unref()
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
