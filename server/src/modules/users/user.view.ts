import type { Prisma } from '../../generated/prisma/client.js'
import { readPreferences } from './preferences.js'

/** The columns the API may send back about a user. Never includes the password hash. */
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  timeZone: true,
  preferences: true,
  onboardedAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect

type PublicUserRow = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>

export function toPublicUser(user: PublicUserRow) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    timeZone: user.timeZone,
    preferences: readPreferences(user.preferences),
    onboarded: user.onboardedAt !== null,
    onboardedAt: user.onboardedAt,
    createdAt: user.createdAt,
  }
}

export type PublicUser = ReturnType<typeof toPublicUser>
