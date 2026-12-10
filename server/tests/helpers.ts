import type { Express } from 'express'
import request from 'supertest'
import { prisma } from '../src/lib/prisma.js'
import type { PublicUser } from '../src/modules/users/user.view.js'

export type Agent = ReturnType<typeof request.agent>
type HttpResponse = Awaited<ReturnType<ReturnType<typeof request>['get']>>

export interface ApiError {
  error: { code: string; message: string; details?: Record<string, string[]> }
}

/** Dates arrive as strings over JSON. */
export type UserJson = Omit<PublicUser, 'onboardedAt' | 'createdAt'> & {
  onboardedAt: string | null
  createdAt: string
}

export const PASSWORD = 'correct horse battery staple'
export const ACCESS = 'edutrack_access'
export const REFRESH = 'edutrack_refresh'

/** Removes every account; sessions, categories and subjects go with them. */
export async function resetDatabase(): Promise<void> {
  await prisma.$executeRaw`TRUNCATE TABLE "User" CASCADE`
}

let seq = 0
export function newAccount(overrides: Record<string, unknown> = {}) {
  seq += 1
  return { name: 'Asha Rao', email: `asha.${seq}@example.com`, password: PASSWORD, ...overrides }
}

/** Signs up a new account and returns a browser-like agent that keeps its cookies. */
export async function signUp(app: Express, overrides: Record<string, unknown> = {}) {
  const account = newAccount(overrides)
  const agent = request.agent(app)
  const res = await agent.post('/api/auth/signup').send(account)
  if (res.status !== 201) throw new Error(`Sign-up failed: ${res.status} ${res.text}`)
  return { agent, account, user: (res.body as { user: UserJson }).user, res }
}

export async function signIn(app: Express, email: string, password = PASSWORD) {
  const agent = request.agent(app)
  const res = await agent.post('/api/auth/signin').send({ email, password })
  return { agent, res }
}

export function setCookieLines(res: HttpResponse): string[] {
  const header = (res.headers as Record<string, unknown>)['set-cookie']
  if (Array.isArray(header))
    return header.filter((line): line is string => typeof line === 'string')
  return typeof header === 'string' ? [header] : []
}

/** The full Set-Cookie line for a cookie, or undefined when the response didn't set it. */
export function setCookieLine(res: HttpResponse, name: string): string | undefined {
  return setCookieLines(res).find((line) => line.startsWith(`${name}=`))
}

/** The cookie's value as set by the response ('' when the response cleared it). */
export function cookieValue(res: HttpResponse, name: string): string | undefined {
  return setCookieLine(res, name)
    ?.split(';')[0]
    ?.slice(name.length + 1)
}

export const errorOf = (res: HttpResponse) => (res.body as ApiError).error
export const userOf = (res: HttpResponse) => (res.body as { user: UserJson }).user
