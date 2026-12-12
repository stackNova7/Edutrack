import { z } from 'zod'

export const CategoryNameSchema = z
  .string({ error: 'Name the category.' })
  .trim()
  .min(1, 'Name the category.')
  .max(40, 'Keep category names to 40 characters or fewer.')

export const CategoryColorSchema = z
  .string({ error: 'Pick a colour.' })
  .regex(/^#[0-9a-f]{6}$/i, 'Use a hex colour such as #2563eb.')
  .transform((color) => color.toLowerCase())

export const CreateCategorySchema = z.object({
  name: CategoryNameSchema,
  color: CategoryColorSchema,
})

export const UpdateCategorySchema = z
  .object({
    name: CategoryNameSchema.optional(),
    color: CategoryColorSchema.optional(),
  })
  .refine(
    (input) => input.name !== undefined || input.color !== undefined,
    'Nothing to update: send a name or a colour.',
  )

/** A new order for a list the person owns, such as their categories or a task's subtasks. */
export const OrderSchema = z.object({
  ids: z
    .array(z.string().max(64), { error: 'Send the ids in their new order.' })
    .min(1, 'Send the ids in their new order.')
    .max(100)
    .refine((ids) => new Set(ids).size === ids.length, 'List each id once.'),
})
