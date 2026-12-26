import { z } from 'zod'

const isTimeZone = (value: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

export const TimeZoneSchema = z
  .string({ error: 'Choose a time zone.' })
  .trim()
  .min(1, 'Choose a time zone.')
  .max(64)
  .refine(isTimeZone, 'Choose a valid time zone, such as Asia/Kolkata.')

export const EmailSchema = z
  .string({ error: 'Enter your email address.' })
  .trim()
  .toLowerCase()
  .max(254, 'Email addresses can be at most 254 characters.')
  .pipe(z.email('Enter a valid email address, such as name@example.com.'))

export const NameSchema = z
  .string({ error: 'Enter your name.' })
  .trim()
  .min(1, 'Enter your name.')
  .max(80, 'Keep your name to 80 characters or fewer.')

// Length is what makes a password strong (NIST SP 800-63B); no composition rules.
// Passwords are never trimmed: spaces are allowed and count.
export const NewPasswordSchema = z
  .string({ error: 'Choose a password.' })
  .min(8, 'Use at least 8 characters.')
  .max(128, 'Use 128 characters or fewer.')

const PasswordSchema = z
  .string({ error: 'Enter your password.' })
  .min(1, 'Enter your password.')
  .max(128, 'That password is longer than any account allows.')

export const SignUpSchema = z.object({
  name: NameSchema,
  email: EmailSchema,
  password: NewPasswordSchema,
  /** The browser's zone, so due dates are right before onboarding asks. */
  timeZone: TimeZoneSchema.optional(),
})

export const SignInSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
})

export const ForgotPasswordSchema = z.object({ email: EmailSchema })

export const ResetPasswordSchema = z.object({
  /** The secret from the emailed link. */
  token: z.string({ error: 'Open the link from the email again.' }).max(200),
  password: NewPasswordSchema,
})

export const CurrentPasswordSchema = z
  .string({ error: 'Enter your current password.' })
  .min(1, 'Enter your current password.')
  .max(128, 'That password is not correct.')
