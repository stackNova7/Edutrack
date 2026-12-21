import { z } from 'zod'
import { TaskPriority, TaskStatus } from '../../generated/prisma/client.js'
import { DateSchema, DueSchema, WeekdaysSchema } from '../../utils/due.js'
import {
  dueRangeError,
  dueRangeInOrder,
  idListParam,
  listParam,
  listQueryFields,
} from '../../utils/list-query.js'

export const MAX_SUBTASKS = 50

const StatusSchema = z.enum(TaskStatus, { error: 'Use one of: todo, in_progress, completed.' })
const PrioritySchema = z.enum(TaskPriority, { error: 'Use one of: low, medium, high, urgent.' })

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

const UntilSchema = DateSchema.nullish()

const RepeatSchema = z.discriminatedUnion(
  'every',
  [
    z.object({ every: z.literal('week'), days: WeekdaysSchema, until: UntilSchema }),
    z.object({
      every: z.literal('month'),
      /** Shorter months use their last day. */
      day: z
        .int('Choose a day of the month, 1 to 31.')
        .min(1, 'Choose a day of the month, 1 to 31.')
        .max(31, 'Choose a day of the month, 1 to 31.'),
      until: UntilSchema,
    }),
  ],
  { error: 'Repeat every week or every month.' },
)
export type RepeatInput = z.infer<typeof RepeatSchema>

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
  repeat: RepeatSchema.nullable().optional(),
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
    /** null stops it repeating, and so does clearing the due date. */
    repeat: RepeatSchema.nullable().optional(),
    /** true hides the task from lists and views; false brings it back. */
    archived: z.boolean({ error: 'Use true or false.' }).optional(),
  })
  .refine(
    (input) => Object.values(input).some((value) => value !== undefined),
    'Nothing to update: send at least one field.',
  )

export const TaskListQuerySchema = z
  .object({
    ...listQueryFields,
    status: listParam(StatusSchema),
    priority: listParam(PrioritySchema),
    categoryId: idListParam('category'),
    archived: z
      .enum(['true', 'false'], { error: 'Use true or false.' })
      .default('false')
      .transform((value) => value === 'true'),
    sort: z
      .enum(['due', 'priority', 'created', 'updated'], {
        error: 'Use one of: due, priority, created, updated.',
      })
      .default('due'),
  })
  .refine(dueRangeInOrder, dueRangeError)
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
