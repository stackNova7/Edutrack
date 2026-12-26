import { z } from 'zod'
import { WEEKDAYS } from '../../lib/time-zones.js'
import { TimeSchema } from '../../utils/due.js'

const NotificationsSchema = z.object({
  /** Remind before tasks, coursework and exams are due. */
  taskReminders: z.boolean(),
  reminderMinutesBefore: z
    .int()
    .min(0)
    .max(7 * 24 * 60, 'Reminders can be at most 7 days before.'),
  /** Once a day: what is due today and what is late. */
  dailySummary: z.boolean(),
  /** When the summary comes, and when work due on a day without a time is announced. */
  summaryTime: TimeSchema,
  /** Say so when a deadline passes and the work is still open. */
  lateReminders: z.boolean(),
  /** Remind before a planned time block starts. */
  blockReminders: z.boolean(),
  blockMinutesBefore: z.int().min(0).max(60, 'Reminders can be at most an hour before a block.'),
})

export const PreferencesSchema = z.object({
  studyDays: z
    .array(z.enum(WEEKDAYS))
    .max(7)
    .refine((days) => new Set(days).size === days.length, 'Each day can only be listed once.'),
  weekStartsOn: z.enum(['mon', 'sun']),
  notifications: NotificationsSchema,
  /** Off until the student turns it on, as questions go to an outside AI service. */
  assistant: z.boolean({ error: 'Use true or false.' }),
})
export type Preferences = z.infer<typeof PreferencesSchema>

/** What a client sends to change some preferences and keep the rest. */
export const PreferencesPatchSchema = PreferencesSchema.partial().extend({
  notifications: NotificationsSchema.partial().optional(),
})
export type PreferencesPatch = z.infer<typeof PreferencesPatchSchema>

export const DEFAULT_PREFERENCES: Preferences = {
  studyDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
  weekStartsOn: 'mon',
  notifications: {
    taskReminders: true,
    reminderMinutesBefore: 60,
    dailySummary: true,
    summaryTime: '08:00',
    lateReminders: true,
    blockReminders: true,
    blockMinutesBefore: 10,
  },
  assistant: false,
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Stored preferences with defaults filled in for anything not saved yet. */
export function readPreferences(stored: unknown): Preferences {
  const saved = isRecord(stored) ? stored : {}
  const parsed = PreferencesSchema.safeParse({
    ...DEFAULT_PREFERENCES,
    ...saved,
    notifications: {
      ...DEFAULT_PREFERENCES.notifications,
      ...(isRecord(saved.notifications) ? saved.notifications : {}),
    },
  })
  return parsed.success ? parsed.data : DEFAULT_PREFERENCES
}

export function mergePreferences(current: Preferences, patch: PreferencesPatch): Preferences {
  return {
    ...current,
    ...patch,
    notifications: { ...current.notifications, ...patch.notifications },
  }
}
