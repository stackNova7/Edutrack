import { z } from 'zod'
import { daysBetween } from '../../lib/time-zones.js'
import { DateSchema } from '../../utils/due.js'

export const MAX_SEMESTERS = 20
export const MAX_GOALS = 100
export const MAX_MILESTONES = 30

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullable()
    // An emptied field means none.
    .transform((text) => text || null)

// ---------------------------------------------------------------- semesters

const SemesterNameSchema = z
  .string({ error: 'Give the semester a name.' })
  .trim()
  .min(1, 'Give the semester a name.')
  .max(40, 'Keep the name to 40 characters or fewer.')

/** Checks the dates of a semester, both as sent and after a change is applied to the saved ones. */
export function semesterDateErrors({ startsOn, endsOn }: { startsOn: string; endsOn: string }) {
  if (endsOn < startsOn) return { endsOn: ['End it on or after the day it starts.'] }
  if (daysBetween(startsOn, endsOn) > 366)
    return { endsOn: ['A semester can be up to a year long.'] }
  return undefined
}

export const CreateSemesterSchema = z
  .object({ name: SemesterNameSchema, startsOn: DateSchema, endsOn: DateSchema })
  .superRefine((semester, ctx) => {
    for (const [path, [message]] of Object.entries(semesterDateErrors(semester) ?? {})) {
      ctx.addIssue({ code: 'custom', path: [path], message: message ?? '' })
    }
  })

export const UpdateSemesterSchema = z
  .object({
    name: SemesterNameSchema.optional(),
    startsOn: DateSchema.optional(),
    endsOn: DateSchema.optional(),
  })
  .refine(
    (changes) => Object.values(changes).some((value) => value !== undefined),
    'Nothing to update: send at least one field.',
  )

// ---------------------------------------------------------------- goals

const TitleSchema = z
  .string({ error: 'Give the goal a title.' })
  .trim()
  .min(1, 'Give the goal a title.')
  .max(120, 'Keep the title to 120 characters or fewer.')

/** A month written like 2026-12. */
const MonthSchema = z
  .string({ error: 'Pick a month.' })
  .regex(/^20\d\d-(0[1-9]|1[0-2])$/, 'Use a month written like 2026-12, between 2000 and 2099.')

const SemesterIdSchema = z.uuid({ error: 'Choose one of your semesters.' })

/** Amounts are typed by hand, so two decimals are plenty: 3.5 km, 12 books. */
const amount = (message: string) =>
  z
    .number({ error: message })
    .finite(message)
    .min(0, message)
    .max(1_000_000_000, 'Use a number up to 1,000,000,000.')
    .transform((value) => Math.round(value * 100) / 100)

const TargetSchema = amount('Use a number above 0.').refine(
  (value) => value > 0,
  'Use a number above 0.',
)
const CurrentSchema = amount('Use 0 or a number above it.')
const UnitSchema = optionalText(30, 'Keep the unit to 30 characters or fewer.')

export const MilestoneTitleSchema = z
  .string({ error: 'Give the milestone a title.' })
  .trim()
  .min(1, 'Give the milestone a title.')
  .max(200, 'Keep milestone titles to 200 characters or fewer.')

export const CreateGoalSchema = z
  .object({
    title: TitleSchema,
    /** The month it is for, or a semester: one of the two. */
    month: MonthSchema.optional(),
    semesterId: SemesterIdSchema.optional(),
    /** A number to reach makes it a number goal; without one it is measured by milestones. */
    target: TargetSchema.optional(),
    current: CurrentSchema.optional(),
    unit: UnitSchema.optional(),
    milestones: z
      .array(MilestoneTitleSchema)
      .max(MAX_MILESTONES, `A goal can have up to ${MAX_MILESTONES} milestones.`)
      .optional(),
  })
  .refine(({ month, semesterId }) => (month === undefined) !== (semesterId === undefined), {
    path: ['month'],
    message: 'Send either month or semesterId.',
  })
  .refine(({ target, milestones }) => target === undefined || milestones === undefined, {
    path: ['milestones'],
    message: 'A goal with a target number has no milestones.',
  })
  .refine(({ target, current, unit }) => target !== undefined || (current === undefined && !unit), {
    path: ['target'],
    message: 'Set a target to count towards.',
  })

/** Sending one kind of period replaces the other. How a goal is measured can't change. */
export const UpdateGoalSchema = z
  .object({
    title: TitleSchema.optional(),
    month: MonthSchema.optional(),
    semesterId: SemesterIdSchema.optional(),
    target: TargetSchema.optional(),
    current: CurrentSchema.optional(),
    unit: UnitSchema.optional(),
  })
  .refine(({ month, semesterId }) => month === undefined || semesterId === undefined, {
    path: ['month'],
    message: 'Send either month or semesterId.',
  })
  .refine(
    (changes) => Object.values(changes).some((value) => value !== undefined),
    'Nothing to update: send at least one field.',
  )

export const CreateMilestoneSchema = z.object({ title: MilestoneTitleSchema })

export const UpdateMilestoneSchema = z
  .object({
    title: MilestoneTitleSchema.optional(),
    isCompleted: z.boolean({ error: 'Use true or false.' }).optional(),
  })
  .refine(
    (input) => input.title !== undefined || input.isCompleted !== undefined,
    'Nothing to update: send a title or isCompleted.',
  )
