import request from 'supertest'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import { type Agent, createItem, createTask, errorOf, resetDatabase, signUp } from './helpers.js'

const app = createApp({ rateLimits: false })

interface Review {
  weekOf: string
  wentWell: string
  toChange: string
  nextFocus: string
}
interface WeekReview {
  weekOf: string
  review: Review | null
  slipped: { tasks: { title: string }[]; academicItems: { title: string }[] }
}

// 23:30 on Wednesday 16 December in India. Last week ran from Monday 7 to Sunday 13.
const NOW = new Date('2026-12-16T18:00:00Z')
const LAST_WEEK = '2026-12-07'
const THIS_WEEK = '2026-12-14'

const student = async () => (await signUp(app, { timeZone: 'Asia/Kolkata' })).agent

async function weekOf(agent: Agent, week: string) {
  const res = await agent.get(`/api/reviews/${week}`)
  if (res.status !== 200) throw new Error(`Reading the review failed: ${res.status} ${res.text}`)
  return res.body as WeekReview
}

const save = (agent: Agent, week: string, notes: Record<string, unknown>) =>
  agent.put(`/api/reviews/${week}`).send(notes)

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

describe('/api/reviews', () => {
  it('needs a signed-in user', async () => {
    expect((await request(app).get('/api/reviews')).status).toBe(401)
    expect((await request(app).get(`/api/reviews/${LAST_WEEK}`)).status).toBe(401)
  })

  it('takes only the first day of a week that has started', async () => {
    const agent = await student()
    const tuesday = await agent.get('/api/reviews/2026-12-08')
    expect(tuesday.status).toBe(400)
    expect(errorOf(tuesday).details).toEqual({ weekOf: ['Use the first day of a week, a Monday.'] })
    const next = await agent.get('/api/reviews/2026-12-21')
    expect(errorOf(next).details).toEqual({ weekOf: ['That week hasn’t started yet.'] })
    expect((await agent.get('/api/reviews/someday')).status).toBe(400)

    await agent
      .patch('/api/me')
      .send({ preferences: { weekStartsOn: 'sun' } })
      .expect(200)
    expect((await agent.get('/api/reviews/2026-12-13')).status).toBe(200)
  })

  it('lists work due that week that slipped, leaving out what was done, archived or an exam', async () => {
    const agent = await student()
    await createTask(agent, { title: 'Missed lab', due: { date: '2026-12-09' } })
    await createTask(agent, { title: 'Done', due: { date: '2026-12-09' }, status: 'completed' })
    const archived = await createTask(agent, { title: 'Put away', due: { date: '2026-12-10' } })
    await agent.patch(`/api/tasks/${archived.id}`).send({ archived: true }).expect(200)
    await createTask(agent, { title: 'Week before', due: { date: '2026-12-06' } })
    await createItem(agent, { title: 'Late essay', due: { date: '2026-12-13' } })
    await createItem(agent, {
      title: 'Handed in',
      due: { date: '2026-12-11' },
      status: 'submitted',
    })
    await createItem(agent, { title: 'Sat exam', due: { date: '2026-12-11' }, type: 'exam' })

    const { review, slipped } = await weekOf(agent, LAST_WEEK)
    expect(review).toBeNull()
    expect(slipped.tasks.map((task) => task.title)).toEqual(['Missed lab'])
    expect(slipped.academicItems.map((item) => item.title)).toEqual(['Late essay'])
  })

  it('counts this week only up to now', async () => {
    const agent = await student()
    await createTask(agent, { title: 'Monday', due: { date: '2026-12-14' } })
    await createTask(agent, { title: 'Friday', due: { date: '2026-12-18' } })
    const { slipped } = await weekOf(agent, THIS_WEEK)
    expect(slipped.tasks.map((task) => task.title)).toEqual(['Monday'])
  })

  it('saves, changes and lists notes, newest week first', async () => {
    const agent = await student()
    const first = await save(agent, LAST_WEEK, { wentWell: '  Finished the lab early ' })
    expect(first.status).toBe(200)
    expect((first.body as { review: Review }).review).toMatchObject({
      weekOf: LAST_WEEK,
      wentWell: 'Finished the lab early',
      toChange: '',
      nextFocus: '',
    })
    await save(agent, LAST_WEEK, { wentWell: 'Lab early', nextFocus: 'Essay draft' }).expect(200)
    await save(agent, THIS_WEEK, { toChange: 'Start sooner' }).expect(200)

    expect((await weekOf(agent, LAST_WEEK)).review).toMatchObject({
      wentWell: 'Lab early',
      nextFocus: 'Essay draft',
    })
    const list = (await agent.get('/api/reviews')).body as { reviews: Review[] }
    expect(list.reviews.map((review) => review.weekOf)).toEqual([THIS_WEEK, LAST_WEEK])
  })

  it('removes a review emptied of every note', async () => {
    const agent = await student()
    await save(agent, LAST_WEEK, { wentWell: 'Something' }).expect(200)
    const emptied = await save(agent, LAST_WEEK, { wentWell: ' ' })
    expect(emptied.body).toEqual({ review: null })
    expect((await agent.get('/api/reviews')).body).toEqual({ reviews: [] })
  })

  it('checks the notes', async () => {
    const agent = await student()
    const res = await save(agent, LAST_WEEK, { wentWell: 'x'.repeat(2001), toChange: 3 })
    expect(res.status).toBe(400)
    expect(Object.keys(errorOf(res).details as object).sort()).toEqual(['toChange', 'wentWell'])
  })

  it("keeps each person's reviews to themselves", async () => {
    const other = await student()
    await save(other, LAST_WEEK, { wentWell: 'Theirs' }).expect(200)
    await createTask(other, { title: 'Their task', due: { date: '2026-12-09' } })
    const agent = await student()
    expect(await weekOf(agent, LAST_WEEK)).toMatchObject({
      review: null,
      slipped: { tasks: [], academicItems: [] },
    })
    expect((await agent.get('/api/reviews')).body).toEqual({ reviews: [] })
  })
})
