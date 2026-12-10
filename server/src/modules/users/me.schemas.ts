import { z } from 'zod'
import {
  CurrentPasswordSchema,
  EmailSchema,
  NameSchema,
  NewPasswordSchema,
  TimeZoneSchema,
} from '../auth/auth.schemas.js'
import { PreferencesPatchSchema } from './preferences.js'

export const UpdateMeSchema = z
  .object({
    name: NameSchema.optional(),
    email: EmailSchema.optional(),
    /** Needed only when the email changes. */
    currentPassword: z.string().max(128).optional(),
    timeZone: TimeZoneSchema.optional(),
    preferences: PreferencesPatchSchema.optional(),
  })
  .refine(
    (input) =>
      [input.name, input.email, input.timeZone, input.preferences].some((v) => v !== undefined),
    'Nothing to update: send a name, email, time zone or preferences.',
  )

export const ChangePasswordSchema = z
  .object({
    currentPassword: CurrentPasswordSchema,
    newPassword: NewPasswordSchema,
  })
  .refine((input) => input.newPassword !== input.currentPassword, {
    path: ['newPassword'],
    message: 'Choose a password different from your current one.',
  })

const hasUniqueNames = (items: { name: string }[]) =>
  new Set(items.map((item) => item.name.toLowerCase())).size === items.length

const CategoryInputSchema = z.object({
  name: z
    .string({ error: 'Name each category.' })
    .trim()
    .min(1, 'Name each category.')
    .max(40, 'Keep category names to 40 characters or fewer.'),
  color: z
    .string({ error: 'Pick a colour for each category.' })
    .regex(/^#[0-9a-f]{6}$/i, 'Use a hex colour such as #2563eb.')
    .transform((color) => color.toLowerCase()),
})

const SubjectInputSchema = z.object({
  name: z
    .string({ error: 'Name each subject.' })
    .trim()
    .min(1, 'Name each subject.')
    .max(80, 'Keep subject names to 80 characters or fewer.'),
  semester: z.string().trim().max(40, 'Keep the semester to 40 characters or fewer.').optional(),
  courseLabel: z.string().trim().max(80, 'Keep the course to 80 characters or fewer.').optional(),
})

export const OnboardingSchema = z.object({
  timeZone: TimeZoneSchema,
  preferences: PreferencesPatchSchema.optional(),
  /** Leave out to start with the default categories. */
  categories: z
    .array(CategoryInputSchema)
    .min(1, 'Keep at least one category.')
    .max(20, 'You can start with up to 20 categories.')
    .refine(hasUniqueNames, 'Each category needs a different name.')
    .optional(),
  subjects: z
    .array(SubjectInputSchema)
    .max(30, 'You can add up to 30 subjects here; add more later.')
    .refine(hasUniqueNames, 'Each subject needs a different name.')
    .default([]),
})
