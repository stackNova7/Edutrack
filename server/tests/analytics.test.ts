import request from 'supertest'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import {
  type Agent,
  createCategory,
  createItem,
  createTask,
  errorOf,
  resetDatabase,
  signUp,
} from './helpers.js'

const app = createApp({ rateLimits: false })

interface Analytics {
  from: string
  to: string
  today: string
  completed: { total: number; tasks: number; academicItems: number }
  due: { total: number; completed: number; percent: number | null }
  now: {
    open: { total: number; tasks: number; academicItems: number }
    overdue: { total: number; tasks: number; academicItems: number }
  }
  time: { plannedMinutes: number; plannedDoneMinutes: number; trackedMinutes: number }
  days: {
    date: string
    completed: number
    plannedMinutes: number
    plannedDoneMinutes: number
    trackedMinutes: number
  }[]
  categories: {
    category: { id: string; name: string } | null
    completed: number
    plannedMinutes: number
    trackedMinutes: number
  }[]
  habits: { name: string; done: number; expected: number; percent: number }[]
  goals: { title: string; progress: { percent: number } }[]
}

// 23:30 on Wednesday 16 December in India. The week runs from Monday 14 to Sunday 20.
const NOW = new Date('2026-12-16T18:00:00Z')
const WEEK = 'from=2026-12-14&to=2026-12-20'

async function analytics(agent: Agent, query = WEEK) {
  const res = await agent.get(`/api/analytics?${query}`)
  if (res.status !== 200) throw new Error(`Analytics failed: ${res.status} ${res.text}`)
  return res.body as Analytics
}

const student = async () => (await signUp(app, { timeZone: 'Asia/Kolkata' })).agent
const dayOf = (body: Analytics, date: string) => body.days.find((day) => day.date === date)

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

describe('/api/analytics', () => {
  it('needs a signed-in user and a real period', async () => {
    expect((await request(app).get(`/api/analytics?${WEEK}`)).status).toBe(401)
    const agent = await student()
    const missing = await agent.get('/api/analytics')
    expect(missing.status).toBe(400)
    expect(errorOf(missing).details).toHaveProperty('from')
    const tooLong = await agent.get('/api/analytics?from=2026-01-01&to=2026-12-31')
    expect(tooLong.status).toBe(400)
  })

  it('is empty for a new account, with every day of the period', async () => {
    const body = await analytics(await student())
    expect(body).toMatchObject({
      from: '2026-12-14',
      to: '2026-12-20',
      today: '2026-12-16',
      completed: { total: 0 },
      due: { total: 0, completed: 0, percent: null },
      now: { open: { total: 0 }, overdue: { total: 0 } },
      time: { plannedMinutes: 0, plannedDoneMinutes: 0, trackedMinutes: 0 },
      categories: [],
      habits: [],
      goals: [],
    })
    expect(body.days.map((day) => day.date)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ])
  })

  it('counts finished and due work, and what is open and late right now', async () => {
    const agent = await student()
    const maths = await createCategory(agent, 'Maths')
    const early = await createTask(agent, {
      title: 'Done early',
      due: { date: '2026-12-30' },
      status: 'completed',
      categoryId: maths.id,
    })
    await createTask(agent, {
      title: 'Done today',
      due: { date: '2026-12-16' },
      status: 'completed',
    })
    await createTask(agent, { title: 'Late', due: { date: '2026-12-15' } })
    await createTask(agent, { title: 'Later', due: { date: '2026-12-18' } })
    await createItem(agent, { title: 'Essay', due: { date: '2026-12-17' }, status: 'submitted' })
    await createItem(agent, { title: 'Lab', due: { date: '2026-12-10' } })
    // Finished on Monday morning in India.
    await prisma.task.update({
      where: { id: early.id },
      data: { completedAt: new Date('2026-12-14T03:00:00Z') },
    })

    const body = await analytics(agent)
    expect(body.completed).toEqual({ total: 3, tasks: 2, academicItems: 1 })
    expect(dayOf(body, '2026-12-14')?.completed).toBe(1)
    expect(dayOf(body, '2026-12-16')?.completed).toBe(2)
    // Due this week: Done today, Late, Later and the essay. The task due on the 30th isn't.
    expect(body.due).toEqual({ total: 4, completed: 2, percent: 50 })
    expect(body.now).toEqual({
      open: { total: 3, tasks: 2, academicItems: 1 },
      overdue: { total: 2, tasks: 1, academicItems: 1 },
    })
    expect(body.categories).toEqual([
      {
        category: { id: maths.id, name: 'Maths', color: maths.color },
        completed: 1,
        plannedMinutes: 0,
        trackedMinutes: 0,
      },
      { category: null, completed: 1, plannedMinutes: 0, trackedMinutes: 0 },
    ])
  })

  it('adds up planned and tracked time per day, splitting time at midnight', async () => {
    const agent = await student()
    const physics = await createCategory(agent, 'Physics')
    const block = await agent.post('/api/schedule').send({
      title: 'Revision',
      date: '2026-12-14',
      start: '18:00',
      end: '19:30',
      repeat: { days: ['mon', 'wed', 'fri'] },
      categoryId: physics.id,
    })
    expect(block.status).toBe(201)
    const { id } = (block.body as { block: { id: string } }).block
    await agent.put(`/api/schedule/${id}/days/2026-12-14`).send({ completed: true }).expect(204)

    const task = await createTask(agent, { title: 'Problem set', categoryId: physics.id })
    // 23:00 on Monday to 01:00 on Tuesday in India.
    await prisma.timeEntry.create({
      data: {
        userId: (await prisma.user.findFirstOrThrow()).id,
        taskId: task.id,
        startedAt: new Date('2026-12-14T17:30:00Z'),
        endedAt: new Date('2026-12-14T19:30:00Z'),
      },
    })
    // The running timer counts up to now: it started 45 minutes ago.
    await agent.post('/api/time-entries/timer/start').send({ label: 'Reading' })
    await prisma.timeEntry.updateMany({
      where: { endedAt: null },
      data: { startedAt: new Date('2026-12-16T17:15:00Z') },
    })

    const body = await analytics(agent)
    expect(dayOf(body, '2026-12-14')).toMatchObject({
      plannedMinutes: 90,
      plannedDoneMinutes: 90,
      trackedMinutes: 60,
    })
    expect(dayOf(body, '2026-12-15')).toMatchObject({ plannedMinutes: 0, trackedMinutes: 60 })
    expect(dayOf(body, '2026-12-16')).toMatchObject({ plannedMinutes: 90, trackedMinutes: 45 })
    expect(body.time).toEqual({ plannedMinutes: 270, plannedDoneMinutes: 90, trackedMinutes: 165 })
    expect(body.categories).toEqual([
      {
        category: { id: physics.id, name: 'Physics', color: physics.color },
        completed: 0,
        plannedMinutes: 270,
        trackedMinutes: 120,
      },
      { category: null, completed: 0, plannedMinutes: 0, trackedMinutes: 45 },
    ])
  })

  it('measures habits against what they ask for, from the day they started', async () => {
    const agent = await student()
    const add = async (input: Record<string, unknown>) => {
      const res = await agent.post('/api/habits').send(input)
      expect(res.status).toBe(201)
      return (res.body as { habit: { id: string } }).habit.id
    }
    const read = await add({ name: 'Read', days: ['mon', 'wed', 'fri'] })
    const run = await add({ name: 'Run', timesPerWeek: 3 })
    await add({ name: 'Weekend walk', days: ['sat', 'sun'] })
    // Read started last week; Run starts today, so it asks for 3 times in 5 days: 3 of them.
    await prisma.habit.update({ where: { id: read }, data: { startsOn: new Date('2026-12-01') } })
    for (const date of ['2026-12-14', '2026-12-15', '2026-12-16']) {
      await agent.put(`/api/habits/${read}/days/${date}`).send({ completed: true }).expect(204)
    }
    await agent.put(`/api/habits/${run}/days/2026-12-16`).send({ completed: true }).expect(204)

    const { habits } = await analytics(agent)
    expect(habits).toEqual([
      // Tuesday isn't a reading day, so it doesn't count.
      { id: read, name: 'Read', done: 2, expected: 3, percent: 66 },
      { id: run, name: 'Run', done: 1, expected: 3, percent: 33 },
      expect.objectContaining({ name: 'Weekend walk', done: 0, expected: 2, percent: 0 }),
    ])
  })

  it('lists the goals whose month or semester overlaps the period, ending soonest first', async () => {
    const agent = await student()
    await agent.post('/api/goals').send({ title: 'January', month: '2027-01' }).expect(201)
    await agent
      .post('/api/goals')
      .send({ title: 'Books', month: '2026-12', target: 4, current: 1, unit: 'books' })
      .expect(201)

    const { goals } = await analytics(agent)
    expect(goals.map(({ title, progress }) => ({ title, percent: progress.percent }))).toEqual([
      { title: 'Books', percent: 25 },
    ])
    const later = await analytics(agent, 'from=2026-12-28&to=2027-01-03')
    expect(later.goals.map((goal) => goal.title)).toEqual(['Books', 'January'])
  })

  it("leaves out other people's records", async () => {
    const other = await student()
    await createTask(other, { title: 'Theirs', due: { date: '2026-12-16' }, status: 'completed' })
    await other.post('/api/time-entries/timer/start').send({}).expect(201)

    const body = await analytics(await student())
    expect(body.completed.total).toBe(0)
    expect(body.time.trackedMinutes).toBe(0)
  })
})
