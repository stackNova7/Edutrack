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

export interface CategoryJson {
  id: string
  name: string
  color: string
  position: number
  openTaskCount: number
}

export interface SubtaskJson {
  id: string
  title: string
  isCompleted: boolean
  position: number
}

export interface TaskJson {
  id: string
  title: string
  description: string | null
  status: 'todo' | 'in_progress' | 'completed'
  priority: 'low' | 'medium' | 'high' | 'urgent'
  categoryId: string | null
  category: { id: string; name: string; color: string } | null
  due: { date: string; time: string | null; at: string } | null
  isOverdue: boolean
  completedAt: string | null
  archived: boolean
  subtasks: SubtaskJson[]
}

export interface TaskListJson {
  tasks: TaskJson[]
  total: number
  limit: number
  offset: number
}

export async function createTask(agent: Agent, input: Record<string, unknown>): Promise<TaskJson> {
  const res = await agent.post('/api/tasks').send(input)
  if (res.status !== 201) throw new Error(`Creating a task failed: ${res.status} ${res.text}`)
  return (res.body as { task: TaskJson }).task
}

export async function createCategory(agent: Agent, name: string, color = '#2563eb') {
  const res = await agent.post('/api/categories').send({ name, color })
  if (res.status !== 201) throw new Error(`Creating a category failed: ${res.status} ${res.text}`)
  return (res.body as { category: CategoryJson }).category
}

export async function listTasks(agent: Agent, query = ''): Promise<TaskListJson> {
  const res = await agent.get(`/api/tasks${query}`)
  if (res.status !== 200) throw new Error(`Listing tasks failed: ${res.status} ${res.text}`)
  return res.body as TaskListJson
}

export const taskOf = (res: HttpResponse) => (res.body as { task: TaskJson }).task

export interface SubjectJson {
  id: string
  name: string
  semester: string | null
  courseLabel: string | null
  openItemCount: number
}

export interface AcademicItemJson {
  id: string
  type: 'assignment' | 'exam' | 'project' | 'lab_record' | 'practical'
  title: string
  instructions: string | null
  notes: string | null
  status: 'todo' | 'in_progress' | 'submitted' | 'completed'
  subjectId: string | null
  subject: { id: string; name: string } | null
  due: { date: string; time: string | null; at: string } | null
  isOverdue: boolean
  submittedAt: string | null
  completedAt: string | null
  links: { id: string; title: string | null; url: string }[]
}

export async function createSubject(agent: Agent, name: string): Promise<SubjectJson> {
  const res = await agent.post('/api/subjects').send({ name })
  if (res.status !== 201) throw new Error(`Creating a subject failed: ${res.status} ${res.text}`)
  return (res.body as { subject: SubjectJson }).subject
}

export const itemOf = (res: HttpResponse) => (res.body as { item: AcademicItemJson }).item

/** Creates an assignment unless the input names another type. */
export async function createItem(agent: Agent, input: Record<string, unknown>) {
  const res = await agent.post('/api/academic-items').send({ type: 'assignment', ...input })
  if (res.status !== 201) throw new Error(`Creating an item failed: ${res.status} ${res.text}`)
  return itemOf(res)
}
