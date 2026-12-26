import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { addDays, dueInstant, localDate, localDue, toDate } from '../../lib/time-zones.js'
import { overdueItems } from '../academics/academic-filters.js'
import { OPEN_STATUSES } from '../academics/academic-status.js'
import { occurrences, patternOf } from '../schedule/occurrences.js'
import { overdueTasks } from '../tasks/task-filters.js'
import { type Preferences, readPreferences } from '../users/preferences.js'
import { blockKey, blockStart, summaryKey, workKey } from './keys.js'

// Reminders aren't planned ahead. Every minute the worker looks at what should have been said
// by now and adds what is missing, so changed due dates need no upkeep, and a worker that was
// down catches up. The unique key on each reminder keeps it from being added twice.

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
/** A deadline that passed longer ago than this isn't news any more. */
const LATE_FOR = DAY
/** How long after its time a summary is still worth sending. */
const SUMMARY_FOR = 60 * MINUTE
const KEEP_DAYS = 30

type Draft = Omit<Prisma.NotificationCreateManyInput, 'userId'>

interface Person {
  id: string
  zone: string
  settings: Preferences['notifications']
}

const workSelect = { id: true, dueAt: true, dueHasTime: true, createdAt: true } as const

interface Work {
  id: string
  dueAt: Date | null
  dueHasTime: boolean
  createdAt: Date
}

/** The tasks and the coursework that match, each with the column that links a reminder to it. */
async function findWork(tasks: Prisma.TaskWhereInput, items: Prisma.AcademicItemWhereInput) {
  const [foundTasks, foundItems] = await Promise.all([
    prisma.task.findMany({ where: { ...tasks, archivedAt: null }, select: workSelect }),
    prisma.academicItem.findMany({ where: items, select: workSelect }),
  ])
  const linked = (work: Work, link: Pick<Draft, 'taskId' | 'academicItemId'>) => ({ work, link })
  return [
    ...foundTasks.map((work) => linked(work, { taskId: work.id })),
    ...foundItems.map((work) => linked(work, { academicItemId: work.id })),
  ]
}

const openWork = (userId: string, dueAt: Prisma.DateTimeFilter) =>
  [
    { userId, dueAt, status: { not: 'completed' as const } },
    { userId, dueAt, status: { in: OPEN_STATUSES } },
  ] as const

/**
 * When to announce work: a set time before it's due or, when it is due on a day without a time,
 * in the morning of that day, or of the day that many days before it.
 */
function announceAt(dueAt: Date, hasTime: boolean, { zone, settings }: Person): Date {
  const minutes = settings.reminderMinutesBefore
  if (hasTime) return new Date(dueAt.getTime() - minutes * MINUTE)
  const { date } = localDue(dueAt, false, zone)
  const daysBefore = Math.floor((minutes * MINUTE) / DAY)
  return dueInstant({ date: addDays(date, -daysBefore), time: settings.summaryTime }, zone)
}

async function dueSoon(person: Person, now: Date): Promise<Draft[]> {
  const { zone, settings } = person
  if (!settings.taskReminders) return []
  const lead = settings.reminderMinutesBefore * MINUTE
  // Work due on a day is announced up to a day earlier than its last moment, and a bit more
  // when the clocks change.
  const until = new Date(now.getTime() + lead + 2 * DAY)
  const work = await findWork(...openWork(person.id, { gt: now, lte: until }))

  return work.flatMap(({ work: { dueAt, ...rest }, link }) => {
    if (!dueAt) return []
    const scheduledAt = announceAt(dueAt, rest.dueHasTime, person)
    // Someone who just added work that is due soon knows about it.
    if (scheduledAt > now || rest.createdAt > scheduledAt) return []
    return [{ kind: 'due', key: workKey('due', { dueAt, ...rest }, zone), scheduledAt, ...link }]
  })
}

async function newlyLate({ id, zone, settings }: Person, now: Date): Promise<Draft[]> {
  if (!settings.lateReminders) return []
  const since = { userId: id, AND: { dueAt: { gt: new Date(now.getTime() - LATE_FOR) } } }
  const work = await findWork(
    { ...since, ...overdueTasks(now) },
    { ...since, ...overdueItems(now) },
  )
  return work.flatMap(({ work, link }) =>
    // Added with a due date that had already passed: they knew.
    work.dueAt && work.createdAt <= work.dueAt
      ? [{ kind: 'late', key: workKey('late', work, zone), scheduledAt: work.dueAt, ...link }]
      : [],
  )
}

async function daySummary({ id, zone, settings }: Person, now: Date): Promise<Draft[]> {
  if (!settings.dailySummary) return []
  const today = localDate(now, zone)
  const at = dueInstant({ date: today, time: settings.summaryTime }, zone)
  if (at > now || now.getTime() - at.getTime() > SUMMARY_FOR) return []

  // Counts what was there at that time, so work added since doesn't bring on a late summary.
  const createdAt = { lte: at }
  const [dueTasks, dueItems] = openWork(id, {
    gte: at,
    lte: dueInstant({ date: today, time: null }, zone),
  })
  const [due, late] = await Promise.all([
    findWork({ ...dueTasks, createdAt }, { ...dueItems, createdAt }),
    findWork(
      { userId: id, createdAt, ...overdueTasks(at) },
      { userId: id, createdAt, ...overdueItems(at) },
    ),
  ])
  if (due.length + late.length === 0) return []
  const counts = { dueCount: due.length, lateCount: late.length }
  return [{ kind: 'summary', key: summaryKey(today), scheduledAt: at, ...counts }]
}

async function blocksStarting({ id, zone, settings }: Person, now: Date): Promise<Draft[]> {
  if (!settings.blockReminders) return []
  // A block just after midnight is announced the day before.
  const today = localDate(now, zone)
  const tomorrow = addDays(today, 1)
  const days = { gte: toDate(today), lte: toDate(tomorrow) }
  const blocks = await prisma.scheduleBlock.findMany({
    where: {
      userId: id,
      startsOn: { lte: days.lte },
      OR: [{ endsOn: null }, { endsOn: { gte: days.gte } }],
    },
    include: { days: { where: { date: days }, select: { date: true, state: true } } },
  })

  return blocks.flatMap((block) =>
    occurrences(patternOf(block), block.days, today, tomorrow).flatMap(({ date, isCompleted }) => {
      const start = blockStart(block, date, zone)
      const scheduledAt = new Date(start.getTime() - settings.blockMinutesBefore * MINUTE)
      if (isCompleted || start <= now || scheduledAt > now || block.createdAt > scheduledAt) {
        return []
      }
      const key = blockKey(block, date)
      return [{ kind: 'block' as const, key, scheduledAt, blockId: block.id, date: toDate(date) }]
    }),
  )
}

/** The people a check is for: those signed in somewhere, as nobody else would see a reminder. */
export async function peopleToRemind(now: Date): Promise<string[]> {
  const people = await prisma.user.findMany({
    where: { sessions: { some: { revokedAt: null, expiresAt: { gt: now } } } },
    select: { id: true },
    orderBy: { id: 'asc' },
  })
  return people.map(({ id }) => id)
}

/** Adds the reminders these people should have had by now. Returns how many were new. */
export async function addReminders(userIds: string[], now: Date): Promise<number> {
  const people = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, timeZone: true, preferences: true },
  })
  let added = 0
  for (const { id, timeZone, preferences } of people) {
    const person = { id, zone: timeZone, settings: readPreferences(preferences).notifications }
    const drafts = await Promise.all(
      [dueSoon, newlyLate, daySummary, blocksStarting].map((find) => find(person, now)),
    )
    const data = drafts.flat().map((draft) => ({ ...draft, userId: id }))
    if (data.length === 0) continue
    added += (await prisma.notification.createMany({ data, skipDuplicates: true })).count
  }
  return added
}

/** Deletes reminders from more than a month ago. */
export async function removeOldReminders(now: Date): Promise<number> {
  const before = new Date(now.getTime() - KEEP_DAYS * DAY)
  return (await prisma.notification.deleteMany({ where: { createdAt: { lt: before } } })).count
}
