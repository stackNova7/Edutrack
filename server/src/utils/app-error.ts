/**
 * An error the API expects and can explain: it carries the HTTP status and a stable
 * machine-readable code that the client can branch on.
 */
export class AppError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export const INVALID_FIELDS_MESSAGE = 'Some fields need fixing before this can be saved.'

/** A 400 that names the fields to fix, in the same shape as a failed schema check. */
export const invalidFields = (details: Record<string, string[]>) =>
  new AppError(400, 'VALIDATION_ERROR', INVALID_FIELDS_MESSAGE, details)
