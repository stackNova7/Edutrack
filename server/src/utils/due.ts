import { z } from 'zod'
import { daysBetween, dueInstant, isSupportedDate, localDue, WEEKDAYS } from '../lib/time-zones.js'

// Due dates as clients send and read them. Tasks and academic items follow the same rules.

export const DateSchema = z
  .string({ error: 'Pick a date.' })
  .refine(isSupportedDate, 'Use a real date written like 2026-12-31, between 2000 and 2100.')

export const TimeSchema = z
  .string({ error: 'Use a 24-hour time like 18:30.' })
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a 24-hour time like 18:30.')

/** The days of the week something happens on. */
export const WeekdaysSchema = z
  .array(z.enum(WEEKDAYS, { error: 'Use mon, tue, wed, thu, fri, sat or sun.' }), {
    error: 'Choose at least one day.',
  })
  .min(1, 'Choose at least one day.')
  .refine((days) => new Set(days).size === days.length, 'Each day can only be listed once.')

/** A month grid is 42 days; this leaves room for a client that loads the months around it. */
const MAX_DAYS = 92

/** The days a calendar or planner screen asks for, both ends included. */
export const DateRangeSchema = z
  .object({ from: DateSchema, to: DateSchema })
  .refine(({ from, to }) => from <= to, {
    path: ['to'],
    message: 'to must be on or after from.',
  })
  .refine(({ from, to }) => daysBetween(from, to) < MAX_DAYS, {
    path: ['to'],
    message: `Ask for up to ${MAX_DAYS} days at a time.`,
  })

/** A due date in the person's own time zone; no time means "any time that day". */
export const DueSchema = z.object({
  date: DateSchema,
  time: TimeSchema.nullish(),
})
export type DueInput = z.infer<typeof DueSchema>

/** Database fields for a due date sent by a client: undefined leaves it, null clears it. */
export function dueFields(due: DueInput | null | undefined, zone: string) {
  if (due === undefined) return {}
  if (due === null) return { dueAt: null, dueHasTime: false }
  const time = due.time ?? null
  return { dueAt: dueInstant({ date: due.date, time }, zone), dueHasTime: time !== null }
}

/**
 * A due date as the API sends it: how the person reads it (date and optional time in their
 * zone) and the exact moment, so clients never do time zone maths.
 */
export function dueView(row: { dueAt: Date | null; dueHasTime: boolean }, zone: string) {
  return row.dueAt ? { ...localDue(row.dueAt, row.dueHasTime, zone), at: row.dueAt } : null
}
