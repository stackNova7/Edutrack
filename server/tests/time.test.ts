import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import { type Agent, errorOf, resetDatabase, signUp } from './helpers.js'

const app = createApp({ rateLimits: false })

interface Entry {
  id: string
  label: string | null
  task: { id: string; title: string } | null
  startedAt: string
  endedAt: string | null
  date: string
  start: string
  end: string | null
  seconds: number | null
}

// 23:30 on Wednesday 16 December in India.
const NOW = new Date('2026-12-16T18:00:00Z')

const entryOf = (res: { body: unknown }) => (res.body as { entry: Entry }).entry
const student = async () => (await signUp(app, { timeZone: 'Asia/Kolkata' })).agent
const later = (minutes: number) => vi.setSystemTime(new Date(Date.now() + minutes * 60_000))

async function addTask(agent: Agent, title = 'Physics lab report') {
  const res = await agent.post('/api/tasks').send({ title })
  return (res.body as { task: { id: string } }).task.id
}

async function addEntry(agent: Agent, input: Record<string, unknown>) {
  const res = await agent.post('/api/time-entries').send({ date: '2026-12-16', ...input })
  if (res.status !== 201) throw new Error(`Adding time failed: ${res.status} ${res.text}`)
  return entryOf(res)
}

async function details(
  agent: Agent,
  path: string,
  input: Record<string, unknown>,
  method = 'post',
) {
  const res = await (method === 'post' ? agent.post(path) : agent.patch(path)).send(input)
  expect(res.status).toBe(400)
  return errorOf(res).details as Record<string, string[]>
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

describe('the timer', () => {
  it('runs for a task until it is stopped', async () => {
    const agent = await student()
    const taskId = await addTask(agent)
    const started = await agent.post('/api/time-entries/timer/start').send({ taskId })
    expect(started.status).toBe(201)
    expect(entryOf(started)).toMatchObject({
      task: { id: taskId, title: 'Physics lab report' },
      date: '2026-12-16',
      start: '23:30',
      end: null,
      seconds: null,
    })
    const running = await agent.get('/api/time-entries/running')
    expect(entryOf(running).id).toBe(entryOf(started).id)

    later(14)
    const stopped = await agent.post('/api/time-entries/timer/stop')
    expect(entryOf(stopped)).toMatchObject({ start: '23:30', end: '23:44', seconds: 840 })
    expect(entryOf(await agent.get('/api/time-entries/running'))).toBeNull()

    const again = await agent.post('/api/time-entries/timer/stop')
    expect(again.status).toBe(409)
    expect(errorOf(again).code).toBe('NOT_RUNNING')
  })

  it('stops the one running when another starts', async () => {
    const agent = await student()
    const first = entryOf(
      await agent.post('/api/time-entries/timer/start').send({ label: ' Revision ' }),
    )
    expect(first.label).toBe('Revision')
    later(10)
    const res = await agent.post('/api/time-entries/timer/start').send({})
    const { stopped, entry } = res.body as { stopped: Entry; entry: Entry }
    expect(stopped).toMatchObject({ id: first.id, seconds: 600 })
    expect(entry).toMatchObject({ label: null, end: null })
    expect(await prisma.timeEntry.count({ where: { endedAt: null } })).toBe(1)
  })

  it('starts only one timer when asked twice at once', async () => {
    const agent = await student()
    const both = await Promise.all([
      agent.post('/api/time-entries/timer/start').send({}),
      agent.post('/api/time-entries/timer/start').send({}),
    ])
    expect(both.map(({ status }) => status)).toEqual([201, 201])
    expect(await prisma.timeEntry.count({ where: { endedAt: null } })).toBe(1)
  })

  it('can start earlier than it was, but its end comes from stopping it', async () => {
    const agent = await student()
    const entry = entryOf(await agent.post('/api/time-entries/timer/start').send({}))
    const path = `/api/time-entries/${entry.id}`
    expect(await details(agent, path, { end: '23:45' }, 'patch')).toHaveProperty('end')
    const moved = await agent.patch(path).send({ start: '23:00' })
    expect(entryOf(moved)).toMatchObject({ start: '23:00', end: null })
  })
})

describe('time added by hand', () => {
  it('is saved on a day in the person’s own time', async () => {
    const agent = await student()
    const taskId = await addTask(agent)
    const entry = await addEntry(agent, { start: '14:00', end: '15:30', taskId })
    expect(entry).toMatchObject({
      startedAt: '2026-12-16T08:30:00.000Z',
      start: '14:00',
      end: '15:30',
      seconds: 5400,
      task: { id: taskId },
    })
  })

  it('has to be over already, end after it starts, and fit beside the rest', async () => {
    const agent = await student()
    const path = '/api/time-entries'
    const day = { date: '2026-12-16' }
    expect(await details(agent, path, { ...day, start: '15:00', end: '14:00' })).toHaveProperty(
      'end',
    )
    expect(await details(agent, path, { ...day, start: '23:00', end: '23:45' })).toHaveProperty(
      'end',
    )
    expect(
      await details(agent, path, { date: '2026-12-17', start: '09:00', end: '10:00' }),
    ).toHaveProperty('start')

    await addEntry(agent, { start: '14:00', end: '15:00' })
    const overlap = await details(agent, path, { ...day, start: '14:30', end: '16:00' })
    expect(overlap.start).toEqual(['This overlaps time you already have, from 14:00 to 15:00.'])
    // Touching ends are fine.
    await addEntry(agent, { start: '15:00', end: '16:00' })

    // The running timer counts up to now.
    await agent.post('/api/time-entries/timer/start').send({})
    later(10)
    expect(await details(agent, path, { ...day, start: '23:25', end: '23:35' })).toHaveProperty(
      'start',
    )
  })

  it('takes only the person’s own tasks', async () => {
    const owner = await student()
    const taskId = await addTask(owner)
    const other = await student()
    expect(
      await details(other, '/api/time-entries', {
        date: '2026-12-16',
        start: '10:00',
        end: '11:00',
        taskId,
      }),
    ).toHaveProperty('taskId')
    expect((await other.post('/api/time-entries/timer/start').send({ taskId })).status).toBe(400)
  })
})

describe('the records', () => {
  it('lists a range of days, newest first, with the total and the running timer', async () => {
    const agent = await student()
    await addEntry(agent, { date: '2026-12-14', start: '09:00', end: '10:00' })
    await addEntry(agent, { start: '18:00', end: '18:30' })
    await addEntry(agent, { date: '2026-12-10', start: '09:00', end: '09:10' })
    await agent.post('/api/time-entries/timer/start').send({})

    const res = await agent.get('/api/time-entries?from=2026-12-14&to=2026-12-16')
    const body = res.body as { entries: Entry[]; totalSeconds: number; running: Entry }
    expect(body.entries.map(({ date, start }) => `${date} ${start}`)).toEqual([
      '2026-12-16 18:00',
      '2026-12-14 09:00',
    ])
    expect(body.totalSeconds).toBe(5400)
    expect(body.running).toMatchObject({ end: null })
  })

  it('lists one task’s records and keeps them when the task is deleted', async () => {
    const agent = await student()
    const taskId = await addTask(agent)
    await addEntry(agent, { start: '09:00', end: '10:00', taskId })
    await addEntry(agent, { start: '11:00', end: '11:20' })
    const res = await agent.get(`/api/time-entries?taskId=${taskId}`)
    expect((res.body as { totalSeconds: number }).totalSeconds).toBe(3600)

    await agent.delete(`/api/tasks/${taskId}`)
    expect(await prisma.timeEntry.count({ where: { taskId: null } })).toBe(2)
  })

  it('moves to another day with both ends, and changes its task and label', async () => {
    const agent = await student()
    const entry = await addEntry(agent, { start: '09:00', end: '10:00', label: 'Reading' })
    const taskId = await addTask(agent)
    const path = `/api/time-entries/${entry.id}`
    const moved = await agent.patch(path).send({ date: '2026-12-15', taskId, label: '' })
    expect(entryOf(moved)).toMatchObject({
      date: '2026-12-15',
      start: '09:00',
      end: '10:00',
      label: null,
      task: { id: taskId },
    })
    const longer = await agent.patch(path).send({ end: '11:15' })
    expect(entryOf(longer).seconds).toBe(8100)
    expect(await details(agent, path, { start: '12:00' }, 'patch')).toHaveProperty('end')
  })

  it('belong to one person', async () => {
    const owner = await student()
    const entry = await addEntry(owner, { start: '09:00', end: '10:00' })
    const other = await student()
    expect((await other.patch(`/api/time-entries/${entry.id}`).send({ label: 'x' })).status).toBe(
      404,
    )
    expect((await other.delete(`/api/time-entries/${entry.id}`)).status).toBe(404)
    const list = await other.get('/api/time-entries?from=2026-12-16&to=2026-12-16')
    expect((list.body as { entries: Entry[] }).entries).toEqual([])

    expect((await owner.delete(`/api/time-entries/${entry.id}`)).status).toBe(204)
    expect(await prisma.timeEntry.count()).toBe(0)
  })
})
