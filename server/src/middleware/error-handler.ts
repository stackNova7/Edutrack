import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError, z } from 'zod'
import { AppError, INVALID_FIELDS_MESSAGE } from '../utils/app-error.js'

// Every error leaves the API in one shape: { error: { code, message, details? } }.

export const notFound: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`))
}

/** What Express and its file server throw for a request they can't answer. */
type HttpError = Error & { type?: string; status?: number }

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined && { details: err.details }),
      },
    })
    return
  }

  if (err instanceof ZodError) {
    // fieldErrors: one list per field for forms; formErrors: problems with the request as a whole.
    const { formErrors, fieldErrors } = z.flattenError(err)
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: formErrors[0] ?? INVALID_FIELDS_MESSAGE,
        details: fieldErrors,
      },
    })
    return
  }

  const httpError = err as HttpError
  if (httpError.type === 'entity.parse.failed') {
    res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'The request body is not valid JSON.' },
    })
    return
  }
  if (httpError.type === 'entity.too.large') {
    res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'The request body is larger than 100 KB.' },
    })
    return
  }

  if (httpError.status === 404) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: `There is no ${req.path}` } })
    return
  }
  if (httpError.status !== undefined && httpError.status >= 400 && httpError.status < 500) {
    res
      .status(httpError.status)
      .json({ error: { code: 'BAD_REQUEST', message: 'The request could not be read.' } })
    return
  }

  req.log.error({ err }, 'Unhandled error')
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong on our side. Please try again in a moment.',
    },
  })
}
