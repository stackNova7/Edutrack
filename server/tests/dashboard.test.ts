import request from 'supertest'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import {
  type AcademicItemJson,
  type Agent,
  createItem,
  createTask,
  resetDatabase,
  signUp,
  type TaskJson,
} from './helpers.js'

const app = createApp({ rateLimits: false })

interface Dashboard {
  date: string
  timeZone: string
  today: { total: number; completed: number; tasks: TaskJson[] }
  deadlines: AcademicItemJson[]
  overdue: { total: number; tasks: number; academicItems: number }
  week: {
    from: string
    to: string
    completed: number
    days: { date: string; completed: number }[]
    due: { total: number; completed: number }
  }
}
const dashboard = async (agent: Agent) => {
  const res = await agent.get('/api/dashboard')
  if (res.status !== 200) throw new Error(`Dashboard failed: ${res.status} ${res.text}`)
  return res.body as Dashboard
}

// 23:30 on Wednesday 16 December in India, still 18:00 that day in UTC.
const NOW = new Date('2026-12-16T18:00:00Z')

async function student() {
  const { agent } = await signUp(app, { timeZone: 'Asia/Kolkata' })
  return {
    agent,
    task: (title: string, date: string, extra = {}) =>
      createTask(agent, { title, due: { date }, ...extra }),
    item: (title: string, date: string, extra = {}) =>
      createItem(agent, { title, due: { date }, ...extra }),
  }
}

beforeEach(async () => {
  await resetDatabase()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})
afterEach(() => {
  vi.useRealTimers()
})
afterAll(async () => {
  await prisma.$disconnect()
})

describe('/api/dashboard', () => {
  it('needs a signed-in user', async () => {
    expect((await request(app).get('/api/dashboard')).status).toBe(401)
  })

  it('is all zeros for a new account', async () => {
    const { agent } = await student()
    expect(await dashboard(agent)).toMatchObject({
      date: '2026-12-16',
      timeZone: 'Asia/Kolkata',
      today: { total: 0, completed: 0, tasks: [] },
      deadlines: [],
      overdue: { total: 0, tasks: 0, academicItems: 0 },
      week: { completed: 0, due: { total: 0, completed: 0 } },
    })
  })

  it("lists today's tasks, open ones first", async () => {
    const { agent, task } = await student()
    await task('Done', '2026-12-16', { status: 'completed' })
    await task('Low', '2026-12-16', { priority: 'low' })
    await task('Urgent', '2026-12-16', { priority: 'urgent' })
    await task('Tomorrow', '2026-12-17')

    const { today } = await dashboard(agent)
    expect(today).toMatchObject({ total: 3, completed: 1 })
    expect(today.tasks.map((entry) => entry.title)).toEqual(['Urgent', 'Low', 'Done'])
  })

  it('shows the next five open deadlines, soonest first', async () => {
    const { agent, item } = await student()
    await item('Missed', '2026-12-15')
    await item('Handed in', '2026-12-17', { status: 'submitted' })
    for (const day of [22, 21, 20, 19, 18, 16]) await item(`Due ${day}`, `2026-12-${day}`)

    const { deadlines } = await dashboard(agent)
    expect(deadlines.map((entry) => entry.title)).toEqual([
      'Due 16',
      'Due 18',
      'Due 19',
      'Due 20',
      'Due 21',
    ])
  })

  it('counts overdue work, leaving out finished, archived and exam entries', async () => {
    const { agent, task, item } = await student()
    await task('Late', '2026-12-15')
    await task('Done late', '2026-12-15', { status: 'completed' })
    const old = await task('Archived', '2026-12-15')
    await agent.patch(`/api/tasks/${old.id}`).send({ archived: true }).expect(200)
    await item('Late essay', '2026-12-10')
    await item('Late lab', '2026-12-11', { type: 'lab_record' })
    await item('Sat exam', '2026-12-11', { type: 'exam' })

    expect((await dashboard(agent)).overdue).toEqual({ total: 3, tasks: 1, academicItems: 2 })
  })

  it('counts finished work per local day, on the day it was handed in', async () => {
    const { agent, task, item } = await student()
    const monday = await task('Monday', '2026-12-01', { status: 'completed' })
    const sunday = await task('Last Sunday', '2026-12-01', { status: 'completed' })
    const lab = await item('Lab', '2026-12-01', { status: 'completed' })
    await item('Essay', '2026-12-01', { status: 'submitted' })
    const at = (iso: string) => ({ completedAt: new Date(iso) })
    // 00:30 on Monday in India, which is still Sunday in UTC; then 23:30 on Sunday in India.
    await prisma.task.update({ where: { id: monday.id }, data: at('2026-12-13T19:00:00Z') })
    await prisma.task.update({ where: { id: sunday.id }, data: at('2026-12-13T18:00:00Z') })
    // Handed in last week, marked this week: that work was done last week.
    await prisma.academicItem.update({
      where: { id: lab.id },
      data: { submittedAt: new Date('2026-12-10T10:00:00Z') },
    })

    const { week } = await dashboard(agent)
    expect(week).toMatchObject({ from: '2026-12-14', to: '2026-12-20', completed: 2 })
    expect(week.days).toEqual([
      { date: '2026-12-14', completed: 1 },
      { date: '2026-12-15', completed: 0 },
      { date: '2026-12-16', completed: 1 },
      { date: '2026-12-17', completed: 0 },
      { date: '2026-12-18', completed: 0 },
      { date: '2026-12-19', completed: 0 },
      { date: '2026-12-20', completed: 0 },
    ])
  })

  it('reports how much of the work due this week is done', async () => {
    const { agent, task, item } = await student()
    await task('Open', '2026-12-18')
    const done = await task('Done', '2026-12-14', { status: 'completed' })
    await item('Essay', '2026-12-19', { status: 'submitted' })
    await item('Exam', '2026-12-20', { type: 'exam' })
    await task('Next week', '2026-12-21')
    const due = async () => (await dashboard(agent)).week.due

    expect(await due()).toEqual({ total: 4, completed: 2 })
    // Archiving finished work keeps its credit.
    await agent.patch(`/api/tasks/${done.id}`).send({ archived: true }).expect(200)
    expect(await due()).toEqual({ total: 4, completed: 2 })
  })

  it('starts the week on Sunday for people who prefer it', async () => {
    const { agent } = await student()
    await agent
      .patch('/api/me')
      .send({ preferences: { weekStartsOn: 'sun' } })
      .expect(200)
    expect((await dashboard(agent)).week).toMatchObject({ from: '2026-12-13', to: '2026-12-19' })
  })

  it("never includes someone else's work", async () => {
    const owner = await student()
    await owner.task('Secret', '2026-12-16')
    await owner.task('Late', '2026-12-15')
    await owner.task('Done', '2026-12-16', { status: 'completed' })
    await owner.item('Essay', '2026-12-18')
    await owner.item('Late essay', '2026-12-15')
    await owner.item('Handed in', '2026-12-18', { status: 'submitted' })
    const other = await student()

    expect(await dashboard(other.agent)).toMatchObject({
      today: { total: 0, tasks: [] },
      deadlines: [],
      overdue: { total: 0 },
      week: { completed: 0, due: { total: 0 } },
    })
  })
})
