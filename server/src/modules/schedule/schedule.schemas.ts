import { z } from 'zod'
import { WEEKDAYS } from '../../lib/time-zones.js'
import { DateSchema, TimeSchema } from '../../utils/due.js'

const TitleSchema = z
  .string({ error: 'Give the block a title.' })
  .trim()
  .min(1, 'Give the block a title.')
  .max(200, 'Keep the title to 200 characters or fewer.')

const CategoryIdSchema = z.uuid({ error: 'Choose one of your categories.' }).nullable()
const TaskIdSchema = z.uuid({ error: 'Choose one of your tasks.' }).nullable()

const RepeatSchema = z.object({
  /** The days of the week it happens on. */
  days: z
    .array(z.enum(WEEKDAYS, { error: 'Use mon, tue, wed, thu, fri, sat or sun.' }), {
      error: 'Choose at least one day.',
    })
    .min(1, 'Choose at least one day.')
    .refine((days) => new Set(days).size === days.length, 'Each day can only be listed once.'),
  /** The last day it can happen; left out, it goes on until it's changed. */
  until: DateSchema.nullish(),
})
export type RepeatInput = z.infer<typeof RepeatSchema>

export const CreateBlockSchema = z.object({
  title: TitleSchema,
  /** The day it happens, or the day a repeating block starts from. */
  date: DateSchema,
  start: TimeSchema,
  /** 00:00 is midnight at the end of the day. */
  end: TimeSchema,
  categoryId: CategoryIdSchema.optional(),
  taskId: TaskIdSchema.optional(),
  repeat: RepeatSchema.nullish(),
})

/**
 * Which days of a repeating block a change is for. Days before it never change, so what was
 * planned and done stays as it was.
 */
const ScopeSchema = z.enum(['day', 'following'], { error: 'Use day or following.' }).default('day')

export const UpdateBlockSchema = z
  .object({
    /** The day being changed. */
    on: DateSchema,
    scope: ScopeSchema,
    title: TitleSchema.optional(),
    date: DateSchema.optional(),
    start: TimeSchema.optional(),
    end: TimeSchema.optional(),
    categoryId: CategoryIdSchema.optional(),
    taskId: TaskIdSchema.optional(),
    /** null stops it repeating. */
    repeat: RepeatSchema.nullable().optional(),
  })
  .refine(
    ({ on: _on, scope: _scope, ...changes }) =>
      Object.values(changes).some((value) => value !== undefined),
    'Nothing to update: send at least one field.',
  )

export const DeleteBlockSchema = z.object({ on: DateSchema, scope: ScopeSchema })

export const CompleteBlockSchema = z.object({
  completed: z.boolean({ error: 'Use true or false.' }),
})
