import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, errorMessage, isSignedOut } from '@/lib/api'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

const json = (body: unknown, status = 200) => Response.json(body, { status })
const failure = (status: number, code: string, message: string, details?: object) =>
  json({ error: { code, message, details } }, status)
const signedOut = () => failure(401, 'UNAUTHENTICATED', 'Please sign in.')

const calls = () => fetchMock.mock.calls.map(([url]) => url)

describe('api', () => {
  it('sends JSON with the cookies and returns the answer', async () => {
    fetchMock.mockResolvedValueOnce(json({ task: { id: '1' } }, 201))

    await expect(api('/tasks', { method: 'POST', body: { title: 'Read' } })).resolves.toEqual({
      task: { id: '1' },
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/tasks', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{"title":"Read"}',
    })
  })

  it('accepts an empty answer', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))
    await expect(api('/tasks/1', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('passes on the API’s message and field errors', async () => {
    fetchMock.mockResolvedValueOnce(
      failure(400, 'VALIDATION_ERROR', 'Check the form.', { title: ['Too long.'] }),
    )
    await expect(api('/tasks')).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Check the form.',
      fields: { title: ['Too long.'] },
    })
  })

  it('says so when the server can’t be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(api('/tasks')).rejects.toMatchObject({ code: 'UNREACHABLE' })

    // What a proxy answers while the API is down.
    fetchMock.mockResolvedValueOnce(new Response('Bad gateway', { status: 502 }))
    await expect(api('/tasks')).rejects.toMatchObject({ code: 'UNREACHABLE' })
  })
})

describe('renewing the session', () => {
  it('renews once and repeats the request', async () => {
    fetchMock
      .mockResolvedValueOnce(signedOut())
      .mockResolvedValueOnce(json({}))
      .mockResolvedValueOnce(json({ tasks: [] }))

    await expect(api('/tasks')).resolves.toEqual({ tasks: [] })
    expect(calls()).toEqual(['/api/tasks', '/api/auth/refresh', '/api/tasks'])
  })

  it('shares one renewal between requests that fail together', async () => {
    let isRenewed = false
    fetchMock.mockImplementation((url) => {
      if (url === '/api/auth/refresh') {
        isRenewed = true
        return Promise.resolve(json({}))
      }
      return Promise.resolve(isRenewed ? json({ url }) : signedOut())
    })

    await Promise.all([api('/tasks'), api('/dashboard'), api('/categories')])
    expect(calls().filter((url) => url === '/api/auth/refresh')).toHaveLength(1)
  })

  it('gives up when the renewal fails, and can renew again later', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(signedOut()))
    await expect(api('/tasks')).rejects.toSatisfy(isSignedOut)
    expect(calls()).toEqual(['/api/tasks', '/api/auth/refresh'])

    fetchMock.mockClear()
    await expect(api('/tasks')).rejects.toSatisfy(isSignedOut)
    expect(calls()).toContain('/api/auth/refresh')
  })

  it('doesn’t renew for a refused sign-in', async () => {
    fetchMock.mockResolvedValueOnce(signedOut())
    await expect(api('/auth/signin', { method: 'POST', body: {} })).rejects.toSatisfy(isSignedOut)
    expect(calls()).toEqual(['/api/auth/signin'])
  })
})

describe('errorMessage', () => {
  it('shows the API’s words but never an internal error', () => {
    expect(errorMessage(new ApiError(409, 'CONFLICT', 'Already there.'))).toBe('Already there.')
    expect(errorMessage(new TypeError('x is undefined'))).not.toContain('undefined')
  })
})
