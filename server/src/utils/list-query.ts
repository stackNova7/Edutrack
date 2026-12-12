import { z } from 'zod'
import { startOfDay } from '../lib/time-zones.js'
import { DateSchema } from './due.js'

// Query parameters shared by the lists of tasks and academic items.

const splitList = (value: unknown): unknown[] => {
  const parts: unknown[] = Array.isArray(value) ? (value as unknown[]) : [value]
  return parts
    .flatMap((part): unknown[] => (typeof part === 'string' ? part.split(',') : [part]))
    .map((part) => (typeof part === 'string' ? part.trim() : part))
    .filter((part) => part !== '')
}

/**
 * Several values for one filter: `?status=todo,in_progress` or `?status=todo&status=in_progress`.
 * An empty one (`?status=`) is the same as leaving it out.
 */
export const listParam = <T extends z.ZodType>(item: T) =>
  z
    .preprocess(splitList, z.array(item).max(20))
    .transform((values) => (values.length > 0 ? values : undefined))
    .optional()

/** Ids of a related record, and `none` for rows without one. */
export const idListParam = (things: string) =>
  listParam(
    z.union([z.uuid(), z.literal('none')], {
      error: `Use ${things} ids, or none for those without a ${things}.`,
    }),
  )

export const listQueryFields = {
  /** Matches text, ignoring case. */
  q: z.string().trim().max(100, 'Keep searches to 100 characters or fewer.').optional(),
  /**
   * today: due today. upcoming: due in the `days` after today.
   * overdue: past due and not finished. All in the person's time zone.
   */
  view: z
    .enum(['today', 'upcoming', 'overdue'], { error: 'Use one of: today, upcoming, overdue.' })
    .optional(),
  days: z.coerce.number().int().min(1).max(90).default(7),
  /** Due on or after this date. */
  dueFrom: DateSchema.optional(),
  /** Due on or before this date. */
  dueTo: DateSchema.optional(),
  order: z.enum(['asc', 'desc'], { error: 'Use asc or desc.' }).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
}

type DueQuery = {
  view?: 'today' | 'upcoming' | 'overdue' | undefined
  days: number
  dueFrom?: string | undefined
  dueTo?: string | undefined
}

export const dueRangeInOrder = ({ dueFrom, dueTo }: Pick<DueQuery, 'dueFrom' | 'dueTo'>) =>
  !dueFrom || !dueTo || dueFrom <= dueTo
export const dueRangeError = { path: ['dueTo'], message: 'dueTo must be on or after dueFrom.' }

/**
 * The due-date conditions a list request asks for; a row must meet all of them.
 * "Overdue" also needs the row to be unfinished, which each module checks its own way.
 */
export function dueConditions(query: DueQuery, zone: string, now: Date) {
  const conditions: { gte?: Date; lt?: Date }[] = []
  if (query.view === 'today') conditions.push(dayRange(zone, now))
  if (query.view === 'upcoming') {
    conditions.push({ gte: startOfDay(zone, now, 1), lt: startOfDay(zone, now, 1 + query.days) })
  }
  if (query.view === 'overdue') conditions.push({ lt: now })
  if (query.dueFrom) conditions.push({ gte: startOfDay(zone, query.dueFrom) })
  if (query.dueTo) conditions.push({ lt: startOfDay(zone, query.dueTo, 1) })
  return conditions
}

/** From the start of one day to the end of another (the same day if left out). */
export function dayRange(zone: string, first: Date | string, last: Date | string = first) {
  return { gte: startOfDay(zone, first), lt: startOfDay(zone, last, 1) }
}

/** Conditions on an id column for `idListParam` values; a row must meet one of them. */
export function idConditions(values: string[]): ({ in: string[] } | null)[] {
  const ids = values.filter((value) => value !== 'none')
  return [...(ids.length > 0 ? [{ in: ids }] : []), ...(values.includes('none') ? [null] : [])]
}

/**
 * Finds `text` anywhere in a column, ignoring case. LIKE treats % and _ as wildcards, so they
 * are escaped: a search for "100%" matches those characters.
 */
export const containsText = (text: string) => ({
  contains: text.replace(/[\\%_]/g, (char) => `\\${char}`),
  mode: 'insensitive' as const,
})
