import { Prisma } from '../generated/prisma/client.js'

/** True when a write broke a unique constraint, e.g. two sign-ups with one email at once. */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}

/** True when an update or delete matched no row, e.g. it was deleted a moment earlier. */
export function isRecordNotFound(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025'
}

/** For `.catch()`: turns the expected Prisma errors into API errors and rethrows the rest. */
export function rethrowAs(map: { notFound?: () => Error; unique?: () => Error }) {
  return (error: unknown): never => {
    if (map.notFound && isRecordNotFound(error)) throw map.notFound()
    if (map.unique && isUniqueViolation(error)) throw map.unique()
    throw error
  }
}
