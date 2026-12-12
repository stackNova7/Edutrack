import { z } from 'zod'
import { TaskPriority, TaskStatus } from '../../generated/prisma/client.js'
import { isSupportedDate } from '../../lib/time-zones.js'

export const MAX_SUBTASKS = 50

const StatusSchema = z.enum(TaskStatus, { error: 'Use one of: todo, in_progress, completed.' })
const PrioritySchema = z.enum(TaskPriority, { error: 'Use one of: low, medium, high, urgent.' })

const DateSchema = z
  .string({ error: 'Pick a date.' })
  .refine(isSupportedDate, 'Use a real date written like 2026-12-31, between 2000 and 2100.')

const TimeSchema = z
  .string({ error: 'Use a 24-hour time like 18:30.' })
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a 24-hour time like 18:30.')

/** A due date in the person's own time zone; no time means "any time that day". */
export const DueSchema = z.object({
  date: DateSchema,
  time: TimeSchema.nullish(),
})
export type DueInput = z.infer<typeof DueSchema>

const TitleSchema = z
  .string({ error: 'Give the task a title.' })
  .trim()
  .min(1, 'Give the task a title.')
  .max(200, 'Keep the title to 200 characters or fewer.')

// Null or an empty string clears it.
const DescriptionSchema = z
  .string({ error: 'The description must be text.' })
  .trim()
  .max(5000, 'Keep the description to 5,000 characters or fewer.')
  .nullable()

const CategoryIdSchema = z.uuid({ error: 'Choose one of your categories.' }).nullable()

export const SubtaskTitleSchema = z
  .string({ error: 'Give the subtask a title.' })
  .trim()
  .min(1, 'Give the subtask a title.')
  .max(200, 'Keep subtask titles to 200 characters or fewer.')

export const CreateTaskSchema = z.object({
  title: TitleSchema,
  description: DescriptionSchema.optional(),
  status: StatusSchema.default('todo'),
  priority: PrioritySchema.default('medium'),
  categoryId: CategoryIdSchema.optional(),
  due: DueSchema.nullable().optional(),
  subtasks: z
    .array(z.object({ title: SubtaskTitleSchema, isCompleted: z.boolean().default(false) }))
    .max(MAX_SUBTASKS, `A task can have up to ${MAX_SUBTASKS} subtasks.`)
    .default([]),
})

export const UpdateTaskSchema = z
  .object({
    title: TitleSchema.optional(),
    description: DescriptionSchema.optional(),
    status: StatusSchema.optional(),
    priority: PrioritySchema.optional(),
    categoryId: CategoryIdSchema.optional(),
    due: DueSchema.nullable().optional(),
    /** true hides the task from lists and views; false brings it back. */
    archived: z.boolean({ error: 'Use true or false.' }).optional(),
  })
  .refine(
    (input) => Object.values(input).some((value) => value !== undefined),
    'Nothing to update: send at least one field.',
  )

/** Accepts `?status=todo,in_progress` as well as `?status=todo&status=in_progress`. */
const splitList = (value: unknown): unknown[] => {
  const parts: unknown[] = Array.isArray(value) ? (value as unknown[]) : [value]
  return parts
    .flatMap((part): unknown[] => (typeof part === 'string' ? part.split(',') : [part]))
    .map((part) => (typeof part === 'string' ? part.trim() : part))
    .filter((part) => part !== '')
}

const listParam = <T extends z.ZodType>(item: T) =>
  z.preprocess(splitList, z.array(item).max(20)).optional()

export const TaskListQuerySchema = z
  .object({
    status: listParam(StatusSchema),
    priority: listParam(PrioritySchema),
    /** Category ids, and `none` for tasks without a category. */
    categoryId: listParam(
      z.union([z.uuid(), z.literal('none')], {
        error: 'Use category ids, or none for tasks without a category.',
      }),
    ),
    /** Matches the title or description, ignoring case. */
    q: z.string().trim().max(100, 'Keep searches to 100 characters or fewer.').optional(),
    /**
     * today: due today. upcoming: due in the `days` after today.
     * overdue: past due and not completed. All in the person's time zone.
     */
    view: z
      .enum(['today', 'upcoming', 'overdue'], { error: 'Use one of: today, upcoming, overdue.' })
      .optional(),
    days: z.coerce.number().int().min(1).max(90).default(7),
    /** Due on or after this date. */
    dueFrom: DateSchema.optional(),
    /** Due on or before this date. */
    dueTo: DateSchema.optional(),
    archived: z
      .enum(['true', 'false'], { error: 'Use true or false.' })
      .default('false')
      .transform((value) => value === 'true'),
    sort: z
      .enum(['due', 'priority', 'created', 'updated'], {
        error: 'Use one of: due, priority, created, updated.',
      })
      .default('due'),
    order: z.enum(['asc', 'desc'], { error: 'Use asc or desc.' }).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    offset: z.coerce.number().int().min(0).max(10_000).default(0),
  })
  .refine((query) => !query.dueFrom || !query.dueTo || query.dueFrom <= query.dueTo, {
    path: ['dueTo'],
    message: 'dueTo must be on or after dueFrom.',
  })
export type TaskListQuery = z.infer<typeof TaskListQuerySchema>

export const CreateSubtaskSchema = z.object({ title: SubtaskTitleSchema })

export const UpdateSubtaskSchema = z
  .object({
    title: SubtaskTitleSchema.optional(),
    isCompleted: z.boolean({ error: 'Use true or false.' }).optional(),
  })
  .refine(
    (input) => input.title !== undefined || input.isCompleted !== undefined,
    'Nothing to update: send a title or isCompleted.',
  )
