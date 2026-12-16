import { z } from 'zod'
import { WeekdaysSchema } from '../../utils/due.js'

const NameSchema = z
  .string({ error: 'Give the habit a name.' })
  .trim()
  .min(1, 'Give the habit a name.')
  .max(80, 'Keep the name to 80 characters or fewer.')

const TargetSchema = z
  .string()
  .trim()
  .max(60, 'Keep the target to 60 characters or fewer.')
  .nullable()
  // An emptied field means no target.
  .transform((target) => target || null)

const TimesPerWeekSchema = z
  .int({ error: 'Use a whole number from 1 to 7.' })
  .min(1, 'Use a whole number from 1 to 7.')
  .max(7, 'Use a whole number from 1 to 7.')

const ONE_FREQUENCY = {
  path: ['timesPerWeek'],
  message: 'Send either days or timesPerWeek.',
}

export const CreateHabitSchema = z
  .object({
    name: NameSchema,
    target: TargetSchema.optional(),
    /** The days it is for, or how many times a week on any days: one of the two. */
    days: WeekdaysSchema.optional(),
    timesPerWeek: TimesPerWeekSchema.optional(),
  })
  .refine(
    ({ days, timesPerWeek }) => (days === undefined) !== (timesPerWeek === undefined),
    ONE_FREQUENCY,
  )

/** Sending one kind of frequency replaces the other. */
export const UpdateHabitSchema = z
  .object({
    name: NameSchema.optional(),
    target: TargetSchema.optional(),
    days: WeekdaysSchema.optional(),
    timesPerWeek: TimesPerWeekSchema.optional(),
  })
  .refine(
    ({ days, timesPerWeek }) => days === undefined || timesPerWeek === undefined,
    ONE_FREQUENCY,
  )
  .refine(
    (changes) => Object.values(changes).some((value) => value !== undefined),
    'Nothing to update: send at least one field.',
  )

export const CheckInSchema = z.object({
  completed: z.boolean({ error: 'Use true or false.' }),
})

/** The fields for a frequency sent by a client, or none when it stays as it is. */
export function frequencyFields(
  input: Pick<z.infer<typeof UpdateHabitSchema>, 'days' | 'timesPerWeek'>,
) {
  if (input.days) return { days: input.days, timesPerWeek: null }
  if (input.timesPerWeek !== undefined) return { days: [], timesPerWeek: input.timesPerWeek }
  return {}
}
