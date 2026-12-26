import { type Job, Queue, Worker } from 'bullmq'
import { Redis } from 'ioredis'
import { env } from './config/env.js'
import { logger } from './lib/logger.js'
import { prisma } from './lib/prisma.js'
import {
  addReminders,
  peopleToRemind,
  removeOldReminders,
} from './modules/notifications/reminders.js'

// The background worker: it makes reminders on time. Run it beside the API, which doesn't need
// it. Several can run at once, as BullMQ gives each job to one of them.

const QUEUE = 'reminders'
/** People looked after by one job, so one failure doesn't hold up everyone. */
const BATCH = 100

// Keeps trying for as long as Redis is away.
const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null })
const queue = new Queue(QUEUE, {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2_000 },
    removeOnComplete: { count: 200 },
    removeOnFail: { count: 200 },
  },
})

async function run(job: Job): Promise<void> {
  switch (job.name) {
    case 'check': {
      const people = await peopleToRemind(new Date())
      const batches = Array.from({ length: Math.ceil(people.length / BATCH) }, (_, index) =>
        people.slice(index * BATCH, (index + 1) * BATCH),
      )
      await queue.addBulk(
        batches.map((userIds, index) => ({
          name: 'remind',
          data: { userIds },
          // The same check tried again adds the same jobs, which BullMQ then ignores.
          opts: { jobId: `remind-${job.id}-${index}` },
        })),
      )
      return
    }
    case 'remind': {
      const { userIds } = job.data as { userIds: string[] }
      const added = await addReminders(userIds, new Date())
      if (added > 0) logger.info(`${added} reminders added`)
      return
    }
    case 'tidy': {
      const removed = await removeOldReminders(new Date())
      logger.info(`${removed} old reminders removed`)
      return
    }
    default:
      throw new Error(`There is no "${job.name}" job`)
  }
}

const worker = new Worker(QUEUE, run, { connection, concurrency: 4 })
worker.on('failed', (job, error) => logger.error({ err: error }, `The ${job?.name} job failed`))

// While Redis is away, every try to reach it reports the same error; once a minute is enough.
const lastLogged = new Map<string, number>()
function onError(error: Error & { code?: string }) {
  const problem = error.code ?? error.message
  if (Date.now() - (lastLogged.get(problem) ?? 0) < 60_000) return
  lastLogged.set(problem, Date.now())
  logger.error(`The reminder queue has a problem: ${problem}`)
}
for (const source of [connection, worker, queue]) {
  ;(source as NodeJS.EventEmitter).on('error', onError)
}

/** Schedules are saved by name, so setting them again updates them instead of adding more. */
async function schedule() {
  await queue.upsertJobScheduler('every-minute', { pattern: '* * * * *' }, { name: 'check' })
  await queue.upsertJobScheduler('every-night', { pattern: '15 3 * * *' }, { name: 'tidy' })
  logger.info('Reminder worker ready')
}

// Each time it connects, as a Redis that restarted may have lost them.
const start = () => void schedule().catch(onError)
if (connection.status === 'ready') start()
connection.on('ready', start)

let shuttingDown = false

async function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) return
  shuttingDown = true
  logger.info(`${signal} received, finishing the current jobs`)
  setTimeout(() => process.exit(1), 10_000).unref()
  await worker.close()
  await queue.close()
  connection.disconnect()
  await prisma.$disconnect()
  process.exit(0)
}

process.on('SIGINT', (signal) => void shutdown(signal))
process.on('SIGTERM', (signal) => void shutdown(signal))
