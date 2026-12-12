type FieldErrors = Record<string, string[] | undefined>

/** An error from the API, or from not reaching it at all. `message` is safe to show people. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  /** Messages for each form field, when the API rejected some of them. */
  readonly fields: FieldErrors

  constructor(status: number, code: string, message: string, fields: FieldErrors = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

const unreachable = () =>
  new ApiError(
    0,
    'UNREACHABLE',
    'EduTrack can’t reach its server. Check your connection, then try again.',
  )

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

async function send(path: string, { method = 'GET', body, signal }: Options): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      ...(body !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      ...(signal && { signal }),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw unreachable()
  }
  if (response.status === 204) return undefined

  const payload = (await response.json().catch(() => null)) as {
    error?: { code: string; message: string; details?: FieldErrors }
  } | null
  if (response.ok) return payload
  // A proxy in front of a stopped API answers without the API's error shape.
  if (!payload?.error) throw unreachable()
  const { code, message, details } = payload.error
  throw new ApiError(response.status, code, message, details)
}

let refreshing: Promise<unknown> | null = null

/** Renews the session cookies. Requests that fail together share one renewal. */
function refreshSession() {
  refreshing ??= send('/auth/refresh', { method: 'POST' }).finally(() => {
    refreshing = null
  })
  return refreshing
}

export const isSignedOut = (error: unknown) =>
  error instanceof ApiError && error.code === 'UNAUTHENTICATED'

/**
 * Calls the API. When the short-lived access cookie has run out, it renews the session once
 * and tries again; if that fails too, the UNAUTHENTICATED error means "sign in again".
 */
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  try {
    return (await send(path, options)) as T
  } catch (error) {
    if (!isSignedOut(error) || path.startsWith('/auth/')) throw error
    await refreshSession()
    return (await send(path, options)) as T
  }
}

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : 'That didn’t work. Please try again.'
