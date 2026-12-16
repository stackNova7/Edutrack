import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import {
  type Agent,
  createCategory,
  createTask,
  errorOf,
  resetDatabase,
  signUp,
} from './helpers.js'

const app = createApp({ rateLimits: false })

interface Block {
  id: string
  date: string
  title: string
  start: string
  end: string
  minutes: number
  isCompleted: boolean
  category: { name: string } | null
  task: { title: string; status: string } | null
  repeat: { days: string[]; until: string | null } | null
}

const blockOf = (res: { body: unknown }) => (res.body as { block: Block }).block

// 14 January 2030 is a Monday.
const MON = '2030-01-14'
const WED = '2030-01-16'
const NEXT_MON = '2030-01-21'
const NEXT_WED = '2030-01-23'
const physics = {
  title: 'Physics',
  date: MON,
  start: '09:00',
  end: '10:00',
  repeat: { days: ['mon', 'wed'] },
}

async function add(agent: Agent, input: Record<string, unknown>) {
  const res = await agent.post('/api/schedule').send(input)
  if (res.status !== 201) throw new Error(`Adding a block failed: ${res.status} ${res.text}`)
  return blockOf(res)
}

async function blocks(agent: Agent, from = MON, to = '2030-01-27') {
  const res = await agent.get(`/api/schedule?from=${from}&to=${to}`)
  if (res.status !== 200) throw new Error(`Schedule failed: ${res.status} ${res.text}`)
  return (res.body as { blocks: Block[] }).blocks
}

/** "2030-01-14 09:00 Physics", with a tick when it's completed. */
const lines = async (agent: Agent, from?: string, to?: string) =>
  (await blocks(agent, from, to)).map(
    (block) => `${block.date} ${block.start} ${block.title}${block.isCompleted ? ' ✓' : ''}`,
  )

const complete = (agent: Agent, id: string, date: string, completed = true) =>
  agent.put(`/api/schedule/${id}/days/${date}`).send({ completed })

async function details(agent: Agent, input: Record<string, unknown>) {
  const res = await agent.post('/api/schedule').send(input)
  expect(res.status).toBe(400)
  return errorOf(res).details
}

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

describe('planning a day', () => {
  it('lists the blocks of a day in order, with their category and task', async () => {
    const { agent } = await signUp(app)
    const category = await createCategory(agent, 'College')
    const task = await createTask(agent, { title: 'Revise unit 3' })
    await add(agent, { title: 'Study', date: MON, start: '18:00', end: '19:30', taskId: task.id })
    await add(agent, {
      title: 'Lab',
      date: MON,
      start: '11:00',
      end: '13:00',
      categoryId: category.id,
    })
    await add(agent, { title: 'Another day', date: WED, start: '08:00', end: '09:00' })

    expect(await blocks(agent, MON, MON)).toMatchObject([
      {
        title: 'Lab',
        start: '11:00',
        end: '13:00',
        minutes: 120,
        isCompleted: false,
        category: { name: 'College' },
        task: null,
        repeat: null,
      },
      { title: 'Study', minutes: 90, category: null, task: { title: 'Revise unit 3' } },
    ])
  })

  it('lets a block end at midnight but not after it', async () => {
    const { agent } = await signUp(app)
    const late = await add(agent, { title: 'Study', date: MON, start: '22:30', end: '00:00' })
    expect(late).toMatchObject({ end: '00:00', minutes: 90 })
    expect(
      await details(agent, { title: 'Study', date: MON, start: '23:00', end: '01:00' }),
    ).toEqual({ end: ['Choose an end after the start. A block ends by midnight.'] })
  })

  it('names the fields that need fixing', async () => {
    const { agent } = await signUp(app)
    expect(
      await details(agent, { title: ' ', date: '2030-02-30', start: '9', end: '10:00' }),
    ).toEqual({
      title: ['Give the block a title.'],
      date: ['Use a real date written like 2026-12-31, between 2000 and 2100.'],
      start: ['Use a 24-hour time like 18:30.'],
    })
    const times = { title: 'Study', date: MON, start: '10:00', end: '10:00' }
    expect(await details(agent, times)).toHaveProperty('end')
  })

  it('keeps a block at the same clock time after a time zone change', async () => {
    const { agent } = await signUp(app, { timeZone: 'Asia/Kolkata' })
    await add(agent, { ...physics, start: '00:30', end: '01:30' })
    await agent.patch('/api/me').send({ timeZone: 'America/New_York' }).expect(200)
    expect(await lines(agent, MON, WED)).toEqual([`${MON} 00:30 Physics`, `${WED} 00:30 Physics`])
  })

  it('changes and moves a block, and keeps its tick', async () => {
    const { agent } = await signUp(app)
    const { id } = await add(agent, { title: 'Gym', date: MON, start: '07:00', end: '08:00' })
    await complete(agent, id, MON).expect(204)

    const moved = await agent
      .patch(`/api/schedule/${id}`)
      .send({ on: MON, date: WED, start: '07:30' })
      .expect(200)
    expect(blockOf(moved)).toMatchObject({ id, date: WED, start: '07:30', isCompleted: true })
    expect(await lines(agent)).toEqual([`${WED} 07:30 Gym ✓`])

    const wrong = await agent.patch(`/api/schedule/${id}`).send({ on: WED, start: '09:00' })
    expect(errorOf(wrong).details).toHaveProperty('end') // it still ends at 08:00
    expect((await agent.patch(`/api/schedule/${id}`).send({ on: WED })).status).toBe(400)
  })

  it('ticks a block off and takes the tick away, however often it is asked', async () => {
    const { agent } = await signUp(app)
    const { id } = await add(agent, { title: 'Gym', date: MON, start: '07:00', end: '08:00' })
    await Promise.all([complete(agent, id, MON), complete(agent, id, MON)])
    expect(await lines(agent)).toEqual([`${MON} 07:00 Gym ✓`])
    await complete(agent, id, MON, false).expect(204)
    await complete(agent, id, MON, false).expect(204)
    expect(await lines(agent)).toEqual([`${MON} 07:00 Gym`])
    await complete(agent, id, WED).expect(404)
    await complete(agent, id, 'someday').expect(404)
  })

  it('keeps the block when its task or category is deleted', async () => {
    const { agent } = await signUp(app)
    const category = await createCategory(agent, 'College')
    const task = await createTask(agent, { title: 'Essay' })
    await add(agent, {
      title: 'Write',
      date: MON,
      start: '09:00',
      end: '10:00',
      categoryId: category.id,
      taskId: task.id,
    })
    await agent.delete(`/api/tasks/${task.id}`).expect(204)
    await agent.delete(`/api/categories/${category.id}`).expect(204)
    expect(await blocks(agent)).toMatchObject([{ title: 'Write', category: null, task: null }])
  })
})

describe('repeating every week', () => {
  it('happens on its days, until its last day', async () => {
    const { agent } = await signUp(app)
    await add(agent, { ...physics, repeat: { days: ['mon', 'wed'], until: NEXT_MON } })
    expect(await lines(agent, '2030-01-01', '2030-03-01')).toEqual([
      `${MON} 09:00 Physics`,
      `${WED} 09:00 Physics`,
      `${NEXT_MON} 09:00 Physics`,
    ])
  })

  it('starts on the first matching day and goes on without a last day', async () => {
    const { agent } = await signUp(app)
    const first = await add(agent, { ...physics, date: '2030-01-15', repeat: { days: ['wed'] } })
    expect(first).toMatchObject({ date: WED, repeat: { days: ['wed'], until: null } })
    expect(await lines(agent, MON, MON)).toEqual([])
    expect(await lines(agent, '2031-06-01', '2031-06-07')).toEqual(['2031-06-04 09:00 Physics'])
  })

  it('needs days that can happen', async () => {
    const { agent } = await signUp(app)
    const repeat = (days: string[], until?: string) =>
      details(agent, { ...physics, repeat: { days, until } })
    expect(await repeat([])).toEqual({ repeat: ['Choose at least one day.'] })
    expect(await repeat(['mon'], '2030-01-13')).toEqual({
      repeat: ['Choose a last day after the first one.'],
    })
    expect(await repeat(['sun'], WED)).toEqual({
      repeat: ['None of these days come before the last day.'],
    })
  })

  it('is ticked off one day at a time', async () => {
    const { agent } = await signUp(app)
    const { id } = await add(agent, physics)
    await complete(agent, id, WED).expect(204)
    expect(await lines(agent)).toEqual([
      `${MON} 09:00 Physics`,
      `${WED} 09:00 Physics ✓`,
      `${NEXT_MON} 09:00 Physics`,
      `${NEXT_WED} 09:00 Physics`,
    ])
  })

  it('changes a single day and leaves the others', async () => {
    const { agent } = await signUp(app)
    const { id } = await add(agent, physics)
    await complete(agent, id, WED).expect(204)

    const changed = await agent
      .patch(`/api/schedule/${id}`)
      .send({ on: WED, title: 'Physics test', date: '2030-01-17', end: '11:00' })
      .expect(200)
    expect(blockOf(changed)).toMatchObject({ date: '2030-01-17', repeat: null, isCompleted: true })
    expect(await lines(agent)).toEqual([
      `${MON} 09:00 Physics`,
      '2030-01-17 09:00 Physics test ✓',
      `${NEXT_MON} 09:00 Physics`,
      `${NEXT_WED} 09:00 Physics`,
    ])
    // That Wednesday is no longer part of the repeating block.
    await complete(agent, id, WED).expect(404)
    await agent.patch(`/api/schedule/${id}`).send({ on: WED, title: 'Again' }).expect(404)
  })

  it('changes a day and all later ones, and leaves the past as it was', async () => {
    const { agent } = await signUp(app)
    const { id } = await add(agent, physics)
    await complete(agent, id, MON).expect(204)
    await complete(agent, id, WED).expect(204)
    await agent.delete(`/api/schedule/${id}?on=${NEXT_WED}`).expect(204)

    const changed = await agent
      .patch(`/api/schedule/${id}`)
      .send({ on: WED, scope: 'following', title: 'Physics II', start: '08:00' })
      .expect(200)
    expect(blockOf(changed)).toMatchObject({ date: WED, isCompleted: true })
    expect(await lines(agent, MON, '2030-01-30')).toEqual([
      `${MON} 09:00 Physics ✓`,
      `${WED} 08:00 Physics II ✓`,
      `${NEXT_MON} 08:00 Physics II`,
      // 23 January stays removed.
      '2030-01-28 08:00 Physics II',
      '2030-01-30 08:00 Physics II',
    ])
  })

  it('can move to other days of the week, or stop repeating', async () => {
    const { agent } = await signUp(app)
    const { id } = await add(agent, physics)
    const moved = await agent
      .patch(`/api/schedule/${id}`)
      .send({ on: NEXT_MON, scope: 'following', repeat: { days: ['tue'] } })
      .expect(200)
    expect(blockOf(moved).date).toBe('2030-01-22')
    expect(await lines(agent)).toEqual([
      `${MON} 09:00 Physics`,
      `${WED} 09:00 Physics`,
      '2030-01-22 09:00 Physics',
    ])

    await agent
      .patch(`/api/schedule/${blockOf(moved).id}`)
      .send({ on: '2030-01-22', scope: 'following', repeat: null })
      .expect(200)
    expect(await lines(agent, MON, '2030-02-28')).toHaveLength(3)
  })

  it('turns a single block into a repeating one', async () => {
    const { agent } = await signUp(app)
    const { id } = await add(agent, { ...physics, repeat: null })
    await complete(agent, id, MON).expect(204)
    await agent
      .patch(`/api/schedule/${id}`)
      .send({ on: MON, repeat: { days: ['mon'] } })
      .expect(200)
    expect(await lines(agent)).toEqual([`${MON} 09:00 Physics ✓`, `${NEXT_MON} 09:00 Physics`])
  })

  it('says why a change only makes sense for one day, or for later ones', async () => {
    const { agent } = await signUp(app)
    const { id } = await add(agent, physics)
    const change = async (input: Record<string, unknown>) => {
      const res = await agent.patch(`/api/schedule/${id}`).send({ on: WED, ...input })
      expect(res.status).toBe(400)
      return errorOf(res).details
    }
    expect(await change({ repeat: { days: ['fri'] } })).toHaveProperty('repeat')
    expect(await change({ scope: 'following', date: '2030-01-18' })).toHaveProperty('date')
    expect(await lines(agent)).toHaveLength(4)
  })

  it('deletes a single day, or a day and all later ones', async () => {
    const { agent } = await signUp(app)
    const { id } = await add(agent, physics)
    await agent.delete(`/api/schedule/${id}?on=${WED}`).expect(204)
    await agent.delete(`/api/schedule/${id}?on=${WED}`).expect(404)
    await agent.delete(`/api/schedule/${id}?on=${NEXT_WED}&scope=following`).expect(204)
    expect(await lines(agent, MON, '2030-02-28')).toEqual([
      `${MON} 09:00 Physics`,
      `${NEXT_MON} 09:00 Physics`,
    ])
    await agent.delete(`/api/schedule/${id}?on=${MON}&scope=following`).expect(204)
    expect(await prisma.scheduleBlock.count()).toBe(0)
    expect(await prisma.scheduleBlockDay.count()).toBe(0)
  })

  it('splits only once when two changes arrive together', async () => {
    const { agent } = await signUp(app)
    const { id } = await add(agent, physics)
    const change = (title: string) =>
      agent.patch(`/api/schedule/${id}`).send({ on: NEXT_MON, scope: 'following', title })
    const results = await Promise.all([change('A'), change('B')])
    expect(results.map((res) => res.status).sort()).toEqual([200, 404])
    expect(await lines(agent)).toHaveLength(4)
  })
})

describe('who can see and change blocks', () => {
  it('asks for a sign-in', async () => {
    const res = await request(app).get(`/api/schedule?from=${MON}&to=${MON}`)
    expect(res.status).toBe(401)
  })

  it("never shows or changes someone else's, nor links to their things", async () => {
    const owner = (await signUp(app)).agent
    const other = (await signUp(app)).agent
    const { id } = await add(owner, physics)
    const category = await createCategory(owner, 'College')
    const task = await createTask(owner, { title: 'Secret' })

    expect(await blocks(other)).toEqual([])
    await other.patch(`/api/schedule/${id}`).send({ on: MON, title: 'Mine' }).expect(404)
    await complete(other, id, MON).expect(404)
    await other.delete(`/api/schedule/${id}?on=${MON}&scope=following`).expect(404)
    expect(await lines(owner)).toHaveLength(4)

    expect(await details(other, { ...physics, categoryId: category.id })).toEqual({
      categoryId: ['Choose one of your categories.'],
    })
    expect(await details(other, { ...physics, taskId: task.id })).toEqual({
      taskId: ['Choose one of your tasks.'],
    })
  })
})
