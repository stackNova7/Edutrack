import { Prisma } from '../generated/prisma/client.js'

/** True when a write broke a unique constraint, e.g. two sign-ups with one email at once. */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}
