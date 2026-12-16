import { z } from 'zod'
import { DateRangeSchema, DateSchema, TimeSchema } from '../../utils/due.js'

const LabelSchema = z
  .string({ error: 'Use text for the label.' })
  .trim()
  .max(120, 'Keep the label to 120 characters or fewer.')
  .transform((label) => label || null)
  .nullable()

const TaskIdSchema = z.uuid({ error: 'Choose one of your tasks.' }).nullable()

export const StartTimerSchema = z.object({
  taskId: TaskIdSchema.optional(),
  label: LabelSchema.optional(),
})

const endsAfterStart = { path: ['end'], message: 'End it after it starts.' }

/** Time added by hand: a day, and a start and end on it, in the person's own time zone. */
export const CreateEntrySchema = z
  .object({
    date: DateSchema,
    start: TimeSchema,
    end: TimeSchema,
    taskId: TaskIdSchema.optional(),
    label: LabelSchema.optional(),
  })
  .refine(({ start, end }) => end > start, endsAfterStart)

export const UpdateEntrySchema = z
  .object({
    date: DateSchema,
    start: TimeSchema,
    end: TimeSchema,
    taskId: TaskIdSchema,
    label: LabelSchema,
  })
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Send at least one field to change.')

/** A range of days, or every record of one task. */
export const EntriesQuerySchema = z.union([
  DateRangeSchema,
  z.object({ taskId: z.uuid({ error: 'Choose one of your tasks.' }) }),
])
