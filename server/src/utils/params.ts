import { z } from 'zod'
import { AppError } from './app-error.js'

const UuidSchema = z.uuid()

/** Also used for records that exist but belong to someone else, so ids reveal nothing. */
export const notFound = (thing: string) =>
  new AppError(404, 'NOT_FOUND', `We couldn't find that ${thing}.`)

/** The id in a route path. A value that isn't a UUID can't name any record: 404. */
export function idParam(value: unknown, thing: string): string {
  const parsed = UuidSchema.safeParse(value)
  if (!parsed.success) throw notFound(thing)
  return parsed.data
}

/**
 * Checks a drag-and-drop reorder: the client must send every id it owns, each once,
 * so a stale screen can't silently drop or duplicate an item.
 */
export function assertCompleteOrder(ids: string[], ownedIds: string[], things: string): void {
  const owned = new Set(ownedIds)
  const complete = ids.length === owned.size && ids.every((id) => owned.has(id))
  if (!complete) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Some fields need fixing before this can be saved.',
      {
        ids: [`Send every one of your ${things}, each once, in the new order.`],
      },
    )
  }
}
