import request from 'supertest'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import { type Agent, errorOf, resetDatabase, signUp } from './helpers.js'

const app = createApp({ rateLimits: false })

interface Habit {
  id: string
  name: string
  target: string | null
  days: string[]
  timesPerWeek: number | null
  startsOn: string
  streak: { unit: string; current: number; best: number }
  checkIns?: string[]
}

const habitOf = (res: { body: unknown }) => (res.body as { habit: Habit }).habit

// 23:30 on Wednesday 16 December in India, still 18:00 that day in UTC.
const NOW = new Date('2026-12-16T18:00:00Z')
const MON = '2026-12-14'
const TUE = '2026-12-15'
const WED = '2026-12-16'
const THU = '2026-12-17'
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

const student = async () => (await signUp(app, { timeZone: 'Asia/Kolkata' })).agent

async function add(agent: Agent, input: Record<string, unknown>) {
  const res = await agent.post('/api/habits').send(input)
  if (res.status !== 201) throw new Error(`Adding a habit failed: ${res.status} ${res.text}`)
  return habitOf(res)
}

async function habits(agent: Agent, from = MON, to = '2026-12-20') {
  const res = await agent.get(`/api/habits?from=${from}&to=${to}`)
  if (res.status !== 200) throw new Error(`Habits failed: ${res.status} ${res.text}`)
  return res.body as { today: string; habits: Habit[] }
}

const checkIn = (agent: Agent, id: string, date: string, completed = true) =>
  agent.put(`/api/habits/${id}/days/${date}`).send({ completed })

async function details(agent: Agent, input: Record<string, unknown>) {
  const res = await agent.post('/api/habits').send(input)
  expect(res.status).toBe(400)
  return errorOf(res).details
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

describe('adding habits', () => {
  it('saves one on chosen days and one a number of times a week', async () => {
    const agent = await student()
    const reading = await add(agent, { name: '  Read ', target: '20 pages', days: WEEK })
    await add(agent, { name: 'Gym', timesPerWeek: 3 })

    expect(reading).toEqual({
      id: reading.id,
      name: 'Read',
      target: '20 pages',
      days: WEEK,
      timesPerWeek: null,
      startsOn: WED,
      streak: { unit: 'day', current: 0, best: 0 },
    })
    const list = await habits(agent)
    expect(list.today).toBe(WED)
    expect(list.habits).toMatchObject([
      { name: 'Read', checkIns: [] },
      { name: 'Gym', target: null, days: [], timesPerWeek: 3, streak: { unit: 'week' } },
    ])
  })

  it('needs a name and exactly one kind of frequency', async () => {
    const agent = await student()
    expect(await details(agent, { name: ' ', days: ['mon'] })).toHaveProperty('name')
    expect(await details(agent, { name: 'Read' })).toHaveProperty('timesPerWeek')
    expect(await details(agent, { name: 'Read', days: ['mon'], timesPerWeek: 2 })).toHaveProperty(
      'timesPerWeek',
    )
    expect(await details(agent, { name: 'Read', days: [] })).toHaveProperty('days')
    expect(await details(agent, { name: 'Read', days: ['mon', 'mon'] })).toHaveProperty('days')
    expect(await details(agent, { name: 'Read', timesPerWeek: 8 })).toHaveProperty('timesPerWeek')
    expect(
      await details(agent, { name: 'Read', days: ['mon'], target: 'x'.repeat(61) }),
    ).toHaveProperty('target')
  })

  it('stops at 50 habits', async () => {
    const agent = await student()
    const { id: userId } = await prisma.user.findFirstOrThrow()
    await prisma.habit.createMany({
      data: Array.from({ length: 50 }, (_, index) => ({
        userId,
        name: `Habit ${index}`,
        timesPerWeek: 1,
        startsOn: new Date(WED),
      })),
    })
    const res = await agent.post('/api/habits').send({ name: 'One more', timesPerWeek: 1 })
    expect(res.status).toBe(409)
    expect(errorOf(res).code).toBe('LIMIT_REACHED')
  })
})

describe('checking in', () => {
  it('marks a day, once, and takes it back', async () => {
    const agent = await student()
    const { id } = await add(agent, { name: 'Read', days: WEEK })
    expect((await checkIn(agent, id, WED)).status).toBe(204)
    expect((await checkIn(agent, id, WED)).status).toBe(204)
    expect((await habits(agent)).habits).toMatchObject([
      { checkIns: [WED], streak: { current: 1, best: 1 } },
    ])

    expect((await checkIn(agent, id, WED, false)).status).toBe(204)
    expect((await habits(agent)).habits).toMatchObject([
      { checkIns: [], streak: { current: 0, best: 0 } },
    ])
  })

  it('takes earlier days, which move the start back', async () => {
    const agent = await student()
    const { id } = await add(agent, { name: 'Read', days: WEEK })
    await checkIn(agent, id, TUE)
    await checkIn(agent, id, MON)
    const { habits: list } = await habits(agent)
    expect(list).toMatchObject([{ startsOn: MON, checkIns: [MON, TUE], streak: { current: 2 } }])
  })

  it('refuses days still to come, in the person’s own time zone', async () => {
    vi.setSystemTime(new Date('2026-12-16T18:25:00Z'))
    const agent = await student()
    const { id } = await add(agent, { name: 'Read', days: WEEK })
    const early = await checkIn(agent, id, THU)
    expect(early.status).toBe(400)
    expect(errorOf(early).details).toHaveProperty('date')

    // A few minutes later it is Thursday in India, though not yet in UTC.
    vi.setSystemTime(new Date('2026-12-16T18:31:00Z'))
    expect((await checkIn(agent, id, THU)).status).toBe(204)
  })

  it('lists the check-ins of the days asked for, with streaks over all of them', async () => {
    const agent = await student()
    const { id } = await add(agent, { name: 'Read', days: WEEK })
    for (const date of ['2026-12-12', '2026-12-13', MON, TUE, WED]) await checkIn(agent, id, date)
    expect((await habits(agent)).habits).toMatchObject([
      { checkIns: [MON, TUE, WED], streak: { current: 5, best: 5 } },
    ])
  })

  it('needs a real date, and true or false', async () => {
    const agent = await student()
    const { id } = await add(agent, { name: 'Read', days: WEEK })
    expect((await checkIn(agent, id, 'yesterday')).status).toBe(404)
    const res = await agent.put(`/api/habits/${id}/days/${WED}`).send({ completed: 'yes' })
    expect(res.status).toBe(400)
  })
})

describe('changing habits', () => {
  it('keeps the check-ins and counts the streaks again for a new frequency', async () => {
    const agent = await student()
    const { id } = await add(agent, { name: 'Read', target: '20 pages', days: WEEK })
    await checkIn(agent, id, MON)
    await checkIn(agent, id, WED)
    expect((await habits(agent)).habits).toMatchObject([{ streak: { current: 1, best: 1 } }])

    const some = await agent.patch(`/api/habits/${id}`).send({ days: ['mon', 'wed'], target: ' ' })
    expect(habitOf(some)).toMatchObject({
      name: 'Read',
      target: null,
      days: ['mon', 'wed'],
      streak: { unit: 'day', current: 2, best: 2 },
    })

    const often = await agent.patch(`/api/habits/${id}`).send({ timesPerWeek: 2 })
    expect(habitOf(often)).toMatchObject({
      days: [],
      timesPerWeek: 2,
      streak: { unit: 'week', current: 1, best: 1 },
    })
    expect((await habits(agent)).habits).toMatchObject([{ checkIns: [MON, WED] }])
  })

  it('needs something to change', async () => {
    const agent = await student()
    const { id } = await add(agent, { name: 'Read', days: WEEK })
    expect((await agent.patch(`/api/habits/${id}`).send({})).status).toBe(400)
    const both = await agent.patch(`/api/habits/${id}`).send({ days: ['mon'], timesPerWeek: 2 })
    expect(both.status).toBe(400)
  })

  it('deletes a habit with its check-ins', async () => {
    const agent = await student()
    const { id } = await add(agent, { name: 'Read', days: WEEK })
    await checkIn(agent, id, WED)
    expect((await agent.delete(`/api/habits/${id}`)).status).toBe(204)
    expect((await habits(agent)).habits).toEqual([])
    expect(await prisma.habitCheckIn.count()).toBe(0)
    expect((await agent.delete(`/api/habits/${id}`)).status).toBe(404)
  })
})

describe('privacy', () => {
  it('needs a signed-in person', async () => {
    const res = await request(app).get(`/api/habits?from=${MON}&to=${WED}`)
    expect(res.status).toBe(401)
  })

  it('never shows or changes someone else’s habits', async () => {
    const owner = await student()
    const other = await student()
    const { id } = await add(owner, { name: 'Read', days: WEEK })

    expect((await habits(other)).habits).toEqual([])
    expect((await other.patch(`/api/habits/${id}`).send({ name: 'Mine' })).status).toBe(404)
    expect((await checkIn(other, id, WED)).status).toBe(404)
    expect((await other.delete(`/api/habits/${id}`)).status).toBe(404)
    expect((await habits(owner)).habits).toMatchObject([{ name: 'Read', checkIns: [] }])
  })
})
