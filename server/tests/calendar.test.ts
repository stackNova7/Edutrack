import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import {
  type Agent,
  createCategory,
  createItem,
  createSubject,
  createTask,
  errorOf,
  resetDatabase,
  signUp,
} from './helpers.js'

const app = createApp({ rateLimits: false })

interface Entry {
  kind: 'task' | 'academic'
  title: string
  due: { date: string; time: string | null; at: string }
}
const feed = async (agent: Agent, from: string, to: string) => {
  const res = await agent.get(`/api/calendar?from=${from}&to=${to}`)
  if (res.status !== 200) throw new Error(`Calendar failed: ${res.status} ${res.text}`)
  return (res.body as { entries: Entry[] }).entries
}

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

describe('/api/calendar', () => {
  it('puts tasks and coursework in one list, by day, all-day entries first', async () => {
    const { agent } = await signUp(app, { timeZone: 'Asia/Kolkata' })
    const category = await createCategory(agent, 'College')
    const subject = await createSubject(agent, 'DBMS')
    await createTask(agent, { title: 'Evening task', due: { date: '2030-01-15', time: '18:00' } })
    await createTask(agent, {
      title: 'All-day task',
      due: { date: '2030-01-15' },
      priority: 'high',
      categoryId: category.id,
    })
    await createItem(agent, {
      type: 'exam',
      title: 'Morning exam',
      due: { date: '2030-01-15', time: '09:00' },
      subjectId: subject.id,
    })
    await createItem(agent, { title: 'Essay', due: { date: '2030-01-14' }, status: 'submitted' })

    expect(await feed(agent, '2030-01-14', '2030-01-15')).toMatchObject([
      { kind: 'academic', title: 'Essay', status: 'submitted', isDone: true, subject: null },
      {
        kind: 'task',
        title: 'All-day task',
        due: { date: '2030-01-15', time: null },
        isDone: false,
        isOverdue: false,
        priority: 'high',
        category: { name: 'College' },
      },
      {
        kind: 'academic',
        title: 'Morning exam',
        due: { date: '2030-01-15', time: '09:00' },
        type: 'exam',
        subject: { name: 'DBMS' },
      },
      { kind: 'task', title: 'Evening task' },
    ])
  })

  it("includes both end days, as days in the person's time zone", async () => {
    const { agent } = await signUp(app, { timeZone: 'Asia/Kolkata' })
    const add = (title: string, date: string, time: string) =>
      createTask(agent, { title, due: { date, time } })
    await add('Before', '2030-01-13', '23:59')
    await add('First minute', '2030-01-14', '00:00') // still 13 January in UTC
    await add('Last minute', '2030-01-15', '23:59')
    await add('After', '2030-01-16', '00:00') // still 15 January in UTC

    const entries = await feed(agent, '2030-01-14', '2030-01-15')
    expect(entries.map((entry) => entry.title)).toEqual(['First minute', 'Last minute'])
  })

  it('leaves out archived and undated tasks', async () => {
    const { agent } = await signUp(app)
    const old = await createTask(agent, { title: 'Old', due: { date: '2030-01-15' } })
    await agent.patch(`/api/tasks/${old.id}`).send({ archived: true }).expect(200)
    await createTask(agent, { title: 'Undated' })
    expect(await feed(agent, '2030-01-01', '2030-01-31')).toEqual([])
  })

  it('asks for a sensible date range', async () => {
    const { agent } = await signUp(app)
    const details = async (query: string) => {
      const res = await agent.get(`/api/calendar${query}`)
      expect(res.status).toBe(400)
      return errorOf(res).details
    }
    expect(await details('')).toEqual({ from: ['Pick a date.'], to: ['Pick a date.'] })
    expect(await details('?from=2030-01-02&to=2030-01-01')).toEqual({
      to: ['to must be on or after from.'],
    })
    expect(await details('?from=2030-01-01&to=2030-04-03')).toEqual({
      to: ['Ask for up to 92 days at a time.'],
    })
    expect(await feed(agent, '2030-01-01', '2030-04-02')).toEqual([]) // exactly 92 days
  })

  it("is private: no sign-in, no entries; and never someone else's", async () => {
    expect((await request(app).get('/api/calendar?from=2030-01-01&to=2030-01-02')).status).toBe(401)
    const owner = (await signUp(app)).agent
    const other = (await signUp(app)).agent
    await createTask(owner, { title: 'Secret', due: { date: '2030-01-15' } })
    await createItem(owner, { title: 'Secret', due: { date: '2030-01-15' } })
    expect(await feed(other, '2030-01-01', '2030-01-31')).toEqual([])
    expect(await feed(owner, '2030-01-01', '2030-01-31')).toHaveLength(2)
  })
})
