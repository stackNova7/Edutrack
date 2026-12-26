import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import {
  addReminders,
  peopleToRemind,
  removeOldReminders,
} from '../src/modules/notifications/reminders.js'
import { type Agent, createItem, createTask, errorOf, resetDatabase, signUp } from './helpers.js'

const app = createApp({ rateLimits: false })
const DAY = 24 * 60 * 60_000

interface Notification {
  id: string
  kind: 'due' | 'late' | 'summary' | 'block'
  at: string
  isRead: boolean
  work?: { id: string; title: string; kind: string; type: string | null; due: { date: string } }
  block?: { id: string; title: string; date: string; start: string }
  dueCount?: number
  lateCount?: number
}

// Everyone here is in Kolkata, 5:30 ahead of UTC. It starts on Wednesday 16 December 2026, 07:00.
const at = (time: string, date = '2026-12-16') => new Date(`${date}T${time}:00+05:30`)

let agents: Agent[] = []

/** Moves the clock and renews everyone's sign-in, as an open page does. */
async function goTo(time: string, date?: string) {
  vi.setSystemTime(at(time, date))
  for (const agent of agents) await agent.post('/api/auth/refresh')
}

beforeEach(async () => {
  agents = []
  await resetDatabase()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(at('07:00'))
})
afterEach(() => {
  vi.useRealTimers()
})
afterAll(async () => {
  await prisma.$disconnect()
})

type Settings = Record<string, boolean | number | string>
const OFF = {
  taskReminders: false,
  lateReminders: false,
  dailySummary: false,
  blockReminders: false,
}

/** Signs someone up with only these reminders on. */
async function student(settings: Settings) {
  const { agent, user } = await signUp(app, { timeZone: 'Asia/Kolkata' })
  agents.push(agent)
  await change(agent, { ...OFF, ...settings })
  return { agent, id: user.id }
}

async function change(agent: Agent, notifications: Settings) {
  const res = await agent.patch('/api/me').send({ preferences: { notifications } })
  expect(res.status).toBe(200)
}

/** Moves the clock, then does what the worker does every minute. */
async function check(time: string, date?: string) {
  await goTo(time, date)
  return addReminders(await peopleToRemind(new Date()), new Date())
}

async function list(agent: Agent) {
  const res = await agent.get('/api/notifications')
  expect(res.status).toBe(200)
  return (res.body as { notifications: Notification[] }).notifications
}

async function addBlock(agent: Agent, input: Record<string, unknown>) {
  const block = { title: 'Physics', date: '2026-12-16', start: '10:00', end: '11:00', ...input }
  const res = await agent.post('/api/schedule').send(block)
  expect(res.status).toBe(201)
  return (res.body as { block: { id: string } }).block
}

describe('before something is due', () => {
  it('comes at the chosen time before, once', async () => {
    const { agent } = await student({ taskReminders: true, reminderMinutesBefore: 60 })
    const task = await createTask(agent, {
      title: 'Essay',
      due: { date: '2026-12-16', time: '12:00' },
    })
    const exam = await createItem(agent, {
      type: 'exam',
      title: 'Algebra',
      due: { date: '2026-12-16', time: '12:30' },
    })

    expect(await check('10:59')).toBe(0)
    expect(await check('11:00')).toBe(1)
    expect(await check('11:01')).toBe(0)
    expect(await check('11:30')).toBe(1)

    expect(await list(agent)).toMatchObject([
      { kind: 'due', work: { id: exam.id, kind: 'academic', type: 'exam' }, isRead: false },
      {
        kind: 'due',
        at: at('11:00').toISOString(),
        work: { id: task.id, title: 'Essay', kind: 'task', type: null },
      },
    ])
  })

  it('comes in the morning for work due on a day, or that many days before', async () => {
    const { agent } = await student({ taskReminders: true, summaryTime: '08:30' })
    await createTask(agent, { title: 'Read chapter 4', due: { date: '2026-12-18' } })
    expect(await check('08:30', '2026-12-17')).toBe(0)

    await change(agent, { reminderMinutesBefore: 24 * 60 })
    expect(await check('08:29', '2026-12-17')).toBe(0)
    expect(await check('08:30', '2026-12-17')).toBe(1)

    await createTask(agent, { title: 'Print notes', due: { date: '2026-12-19' } })
    await change(agent, { reminderMinutesBefore: 60 })
    expect(await check('08:29', '2026-12-19')).toBe(0)
    expect(await check('08:30', '2026-12-19')).toBe(1)
  })

  it('catches up after the worker was down, but not once the time has passed', async () => {
    const { agent } = await student({ taskReminders: true })
    await createTask(agent, { title: 'Essay', due: { date: '2026-12-16', time: '12:00' } })
    await createTask(agent, { title: 'Quiz', due: { date: '2026-12-16', time: '11:30' } })
    expect(await check('11:45')).toBe(1)
    expect(await list(agent)).toMatchObject([{ work: { title: 'Essay' } }])
  })

  it('leaves out work added after its reminder time, finished work and archived tasks', async () => {
    const { agent } = await student({ taskReminders: true })
    const due = { date: '2026-12-16', time: '07:30' }
    await createTask(agent, { title: 'Just added', due })
    const later = { date: '2026-12-16', time: '12:00' }
    const done = await createTask(agent, { title: 'Done', due: later })
    await agent.patch(`/api/tasks/${done.id}`).send({ status: 'completed' })
    const archived = await createTask(agent, { title: 'Archived', due: later })
    await agent.patch(`/api/tasks/${archived.id}`).send({ archived: true })
    await createItem(agent, { title: 'Handed in', status: 'submitted', due: later })
    expect(await check('07:10')).toBe(0)
    expect(await check('11:00')).toBe(0)
  })

  it('goes when the due date moves, and comes again for the new one', async () => {
    const { agent } = await student({ taskReminders: true })
    const task = await createTask(agent, {
      title: 'Essay',
      due: { date: '2026-12-16', time: '12:00' },
    })
    await check('11:00')
    await agent.patch(`/api/tasks/${task.id}`).send({ due: { date: '2026-12-17', time: '12:00' } })
    expect(await list(agent)).toEqual([])
    expect(await check('11:00', '2026-12-17')).toBe(1)
    expect(await list(agent)).toMatchObject([{ work: { due: { date: '2026-12-17' } } }])
  })
})

describe('when something is late', () => {
  it('comes once the due time passes, in place of the earlier reminder', async () => {
    const { agent } = await student({ taskReminders: true, lateReminders: true })
    const task = await createTask(agent, {
      title: 'Essay',
      due: { date: '2026-12-16', time: '12:00' },
    })
    await check('11:00')
    expect(await check('12:01')).toBe(1)
    expect(await check('12:02')).toBe(0)
    expect(await list(agent)).toMatchObject([{ kind: 'late', work: { title: 'Essay' } }])

    await agent.patch(`/api/tasks/${task.id}`).send({ status: 'completed' })
    expect(await list(agent)).toEqual([])
  })

  it('waits for the day to end when there is no time, and never comes for exams', async () => {
    const { agent } = await student({ lateReminders: true })
    await createItem(agent, { title: 'Lab record', due: { date: '2026-12-16' } })
    await createItem(agent, { type: 'exam', title: 'Algebra', due: { date: '2026-12-16' } })
    expect(await check('23:59')).toBe(0)
    expect(await check('00:00', '2026-12-17')).toBe(1)
    expect(await list(agent)).toMatchObject([{ work: { title: 'Lab record' } }])
  })

  it('leaves out work that was late when it was added, or more than a day ago', async () => {
    const { agent } = await student({ lateReminders: true })
    await createTask(agent, { title: 'Old', due: { date: '2026-12-15' } })
    await createTask(agent, { title: 'Essay', due: { date: '2026-12-16', time: '12:00' } })
    expect(await check('07:01')).toBe(0)
    expect(await check('12:01', '2026-12-17')).toBe(0)
  })
})

describe('the morning summary', () => {
  it('counts what is due today and what is late', async () => {
    const { agent } = await student({ dailySummary: true, summaryTime: '08:00' })
    await createTask(agent, { title: 'Late', due: { date: '2026-12-15' } })
    await createTask(agent, { title: 'Today', due: { date: '2026-12-16' } })
    await createItem(agent, { title: 'Tonight', due: { date: '2026-12-16', time: '20:00' } })
    await createTask(agent, { title: 'Tomorrow', due: { date: '2026-12-17' } })

    expect(await check('07:59')).toBe(0)
    expect(await check('08:00')).toBe(1)
    expect(await check('08:01')).toBe(0)
    expect(await list(agent)).toMatchObject([{ kind: 'summary', dueCount: 2, lateCount: 1 }])

    // It's about one day, so it goes when the next one starts.
    await goTo('00:01', '2026-12-17')
    expect(await list(agent)).toEqual([])
  })

  it('is not sent when there is nothing to do, or long after its time', async () => {
    const { agent } = await student({ dailySummary: true, summaryTime: '08:00' })
    expect(await check('08:00')).toBe(0)
    await createTask(agent, { title: 'Added at 8', due: { date: '2026-12-16' } })
    await goTo('08:05')
    await createTask(agent, { title: 'Tomorrow', due: { date: '2026-12-17' } })
    expect(await check('09:01', '2026-12-17')).toBe(0)
  })
})

describe('planned blocks', () => {
  it('come a few minutes before, on each day of a repeating block', async () => {
    const { agent } = await student({ blockReminders: true, blockMinutesBefore: 10 })
    const block = await addBlock(agent, { repeat: { days: ['wed', 'fri'] } })
    expect(await check('09:49')).toBe(0)
    expect(await check('09:50')).toBe(1)
    expect(await check('09:51')).toBe(0)
    expect(await list(agent)).toMatchObject([
      { kind: 'block', block: { id: block.id, date: '2026-12-16', start: '10:00' } },
    ])

    expect(await check('09:50', '2026-12-17')).toBe(0)
    expect(await check('09:50', '2026-12-18')).toBe(1)
    expect(await list(agent)).toMatchObject([{ block: { date: '2026-12-18' } }])
    await goTo('11:00', '2026-12-18')
    expect(await list(agent)).toEqual([])
  })

  it('come the evening before for a block just after midnight', async () => {
    const { agent } = await student({ blockReminders: true, blockMinutesBefore: 10 })
    await addBlock(agent, { date: '2026-12-17', start: '00:05', end: '01:00' })
    expect(await check('23:55')).toBe(1)
  })

  it('are left out once done, and not sent after the start', async () => {
    const { agent } = await student({ blockReminders: true })
    const block = await addBlock(agent, {})
    await addBlock(agent, { title: 'Missed', start: '09:00', end: '09:40' })
    expect(await check('09:30')).toBe(0)
    await prisma.scheduleBlockDay.create({
      data: { blockId: block.id, date: new Date('2026-12-16'), state: 'completed' },
    })
    expect(await check('09:55')).toBe(0)
  })
})

describe('who gets them', () => {
  it('sends nothing that is switched off, and nothing to someone signed out', async () => {
    const { agent } = await student({})
    await createTask(agent, { title: 'Essay', due: { date: '2026-12-16', time: '12:00' } })
    await addBlock(agent, { start: '11:05', end: '12:00' })
    expect(await check('08:00')).toBe(0)
    expect(await check('11:00')).toBe(0)
    expect(await check('12:01')).toBe(0)

    await change(agent, { lateReminders: true })
    await agent.post('/api/auth/signout')
    expect(await peopleToRemind(new Date())).toEqual([])
  })

  it('adds each one once when two workers check at the same time', async () => {
    const { agent, id } = await student({ lateReminders: true })
    await createTask(agent, { title: 'Essay', due: { date: '2026-12-16', time: '12:00' } })
    await goTo('12:01')
    const added = await Promise.all([1, 2, 3].map(() => addReminders([id], new Date())))
    expect(added.reduce((sum, count) => sum + count, 0)).toBe(1)
  })

  it('refuses settings out of range', async () => {
    const { agent } = await student({})
    const save = (notifications: Settings) =>
      agent.patch('/api/me').send({ preferences: { notifications } })
    expect((await save({ summaryTime: '25:00' })).status).toBe(400)
    expect((await save({ blockMinutesBefore: 61 })).status).toBe(400)
  })
})

describe('reading them', () => {
  it('marks only the person’s own as read', async () => {
    const one = await student({ lateReminders: true })
    const two = await student({ lateReminders: true })
    for (const { agent } of [one, two]) {
      await createTask(agent, { title: 'Essay', due: { date: '2026-12-16', time: '12:00' } })
    }
    expect(await check('12:01')).toBe(2)
    const [mine] = await list(one.agent)
    const [theirs] = await list(two.agent)
    const ids = [mine?.id, theirs?.id]
    expect((await one.agent.post('/api/notifications/read').send({ ids })).status).toBe(204)
    expect(await list(one.agent)).toMatchObject([{ isRead: true }])
    expect(await list(two.agent)).toMatchObject([{ isRead: false }])
  })

  it('needs ids, and a signed-in person', async () => {
    const { agent } = await student({})
    const res = await agent.post('/api/notifications/read').send({ ids: [] })
    expect(res.status).toBe(400)
    expect(errorOf(res).details).toMatchObject({ ids: ['Send at least one id.'] })
    await agent.post('/api/auth/signout')
    expect((await agent.get('/api/notifications')).status).toBe(401)
  })

  it('go with the task they are about, and after a month', async () => {
    const { agent } = await student({ lateReminders: true })
    const task = await createTask(agent, {
      title: 'Essay',
      due: { date: '2026-12-16', time: '12:00' },
    })
    await createTask(agent, { title: 'Quiz', due: { date: '2026-12-16', time: '12:00' } })
    await check('12:01')
    await agent.delete(`/api/tasks/${task.id}`)
    expect(await prisma.notification.count()).toBe(1)
    expect(await removeOldReminders(new Date(Date.now() + 29 * DAY))).toBe(0)
    expect(await removeOldReminders(new Date(Date.now() + 31 * DAY))).toBe(1)
  })
})
