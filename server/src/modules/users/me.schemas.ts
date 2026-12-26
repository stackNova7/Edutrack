import { z } from 'zod'
import { CreateSubjectSchema } from '../academics/subjects.schemas.js'
import {
  CurrentPasswordSchema,
  EmailSchema,
  NameSchema,
  NewPasswordSchema,
  TimeZoneSchema,
} from '../auth/auth.schemas.js'
import { CategoryColorSchema, CategoryNameSchema } from '../categories/categories.schemas.js'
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

/** The password shows it's the owner asking, not someone at a computer left signed in. */
export const DeleteAccountSchema = z.object({ currentPassword: CurrentPasswordSchema })

const hasUniqueNames = (items: { name: string }[]) =>
  new Set(items.map((item) => item.name.toLowerCase())).size === items.length

// Same rules as creating a category later in Settings.
const CategoryInputSchema = z.object({ name: CategoryNameSchema, color: CategoryColorSchema })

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
    .array(CreateSubjectSchema)
    .max(30, 'You can add up to 30 subjects here; add more later.')
    .refine(hasUniqueNames, 'Each subject needs a different name.')
    .default([]),
})
