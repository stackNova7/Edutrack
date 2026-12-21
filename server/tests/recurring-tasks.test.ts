import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import { dateAfter } from '../src/modules/tasks/repeat.js'
import {
  type Agent,
  type TaskJson,
  createTask,
  errorOf,
  listTasks,
  resetDatabase,
  signUp,
} from './helpers.js'

const app = createApp({ rateLimits: false })
const MONDAYS = { every: 'week', days: ['mon'] }

interface Saved {
  task: TaskJson
  next: TaskJson | null
}

const change = async (agent: Agent, id: string, body: Record<string, unknown>) => {
  const res = await agent.patch(`/api/tasks/${id}`).send(body)
  expect(res.status).toBe(200)
  return res.body as Saved
}
const finish = (agent: Agent, id: string) => change(agent, id, { status: 'completed' })
const openTasks = async (agent: Agent) => (await listTasks(agent, '?status=todo,in_progress')).tasks

// Wednesday 16 December 2026, 14:30 in Kolkata.
beforeEach(async () => {
  await resetDatabase()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-16T09:00:00Z'))
})
afterEach(() => {
  vi.useRealTimers()
})
afterAll(async () => {
  await prisma.$disconnect()
})
const student = async () => (await signUp(app, { timeZone: 'Asia/Kolkata' })).agent

describe('the dates of a repeat', () => {
  it('goes to the next chosen day of the week', () => {
    const repeat = { every: 'week' as const, days: ['mon' as const, 'thu' as const] }
    expect(dateAfter(repeat, '2026-12-14')).toBe('2026-12-17')
    expect(dateAfter(repeat, '2026-12-17')).toBe('2026-12-21')
  })

  it('uses the last day of a shorter month, then goes back to the chosen day', () => {
    const repeat = { every: 'month' as const, day: 31 }
    expect(dateAfter(repeat, '2026-12-31')).toBe('2027-01-31')
    expect(dateAfter(repeat, '2027-01-31')).toBe('2027-02-28')
    expect(dateAfter(repeat, '2027-02-28')).toBe('2027-03-31')
    expect(dateAfter({ every: 'month', day: 20 }, '2026-12-16')).toBe('2026-12-20')
  })
})

describe('setting a repeat', () => {
  it('is sent back as it was saved, and null stops it', async () => {
    const agent = await student()
    const task = await createTask(agent, {
      title: 'Lab report',
      due: { date: '2026-12-21' },
      repeat: { ...MONDAYS, until: '2027-01-31' },
    })
    expect(task).toMatchObject({ repeat: { ...MONDAYS, until: '2027-01-31' } })

    const monthly = await change(agent, task.id, { repeat: { every: 'month', day: 31 } })
    expect(monthly.task).toMatchObject({ repeat: { every: 'month', day: 31, until: null } })
    expect((await change(agent, task.id, { repeat: null })).task).toMatchObject({ repeat: null })
  })

  it('needs a due date and an end after it', async () => {
    const agent = await student()
    const noDue = await agent.post('/api/tasks').send({ title: 'Lab report', repeat: MONDAYS })
    expect(noDue.status).toBe(400)
    expect(Object.keys(errorOf(noDue).details ?? {})).toEqual(['due'])

    const ended = await agent.post('/api/tasks').send({
      title: 'Lab report',
      due: { date: '2026-12-21' },
      repeat: { ...MONDAYS, until: '2026-12-20' },
    })
    expect(Object.keys(errorOf(ended).details ?? {})).toEqual(['repeat'])

    for (const repeat of [
      { every: 'week', days: [] },
      { every: 'month', day: 32 },
      { every: 'year' },
    ]) {
      const res = await agent
        .post('/api/tasks')
        .send({ title: 'Lab report', due: { date: '2026-12-21' }, repeat })
      expect(res.status).toBe(400)
    }
  })

  it('stops when the due date is cleared', async () => {
    const agent = await student()
    const { id } = await createTask(agent, {
      title: 'Lab report',
      due: { date: '2026-12-21' },
      repeat: MONDAYS,
    })
    expect((await change(agent, id, { due: null })).task).toMatchObject({ due: null, repeat: null })
  })
})

describe('finishing a repeating task', () => {
  it('adds the next one with the same details and its subtasks to do again', async () => {
    const agent = await student()
    const task = await createTask(agent, {
      title: 'Lab report',
      description: 'Use the template',
      priority: 'high',
      due: { date: '2026-12-21', time: '18:00' },
      repeat: MONDAYS,
      subtasks: [{ title: 'Graphs', isCompleted: true }, { title: 'Write-up' }],
    })
    const saved = await finish(agent, task.id)

    expect(saved.task.status).toBe('completed')
    expect(saved.next).toMatchObject({
      title: 'Lab report',
      description: 'Use the template',
      priority: 'high',
      status: 'todo',
      due: { date: '2026-12-28', time: '18:00' },
      repeat: { ...MONDAYS, until: null },
      subtasks: [
        { title: 'Graphs', isCompleted: false },
        { title: 'Write-up', isCompleted: false },
      ],
    })
    expect(await openTasks(agent)).toHaveLength(1)
  })

  it('skips the dates that were missed, but not today', async () => {
    const agent = await student()
    const late = { title: 'Lab report', due: { date: '2026-11-30' } }
    const mondays = await createTask(agent, { ...late, repeat: MONDAYS })
    expect((await finish(agent, mondays.id)).next?.due?.date).toBe('2026-12-21')

    const daily = { every: 'week', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] }
    const everyDay = await createTask(agent, { ...late, repeat: daily })
    expect((await finish(agent, everyDay.id)).next?.due?.date).toBe('2026-12-16')

    // 9:00 today has already gone by.
    const timed = await createTask(agent, {
      title: 'Revise',
      due: { date: '2026-12-15', time: '09:00' },
      repeat: daily,
    })
    expect((await finish(agent, timed.id)).next?.due?.date).toBe('2026-12-17')
  })

  it('does not hand out the same date again after it was moved earlier', async () => {
    const agent = await student()
    const first = await createTask(agent, {
      title: 'Lab report',
      due: { date: '2026-12-14' },
      repeat: MONDAYS,
    })
    const { next } = await finish(agent, first.id)
    expect(next?.due?.date).toBe('2026-12-21')
    await change(agent, next?.id ?? '', { due: { date: '2026-12-18' } })
    expect((await finish(agent, next?.id ?? '')).next?.due?.date).toBe('2026-12-28')
  })

  it('stops after the last day, and when the task is archived', async () => {
    const agent = await student()
    const due = { date: '2026-12-21' }
    const last = await createTask(agent, {
      title: 'Lab report',
      due,
      repeat: { ...MONDAYS, until: '2026-12-27' },
    })
    expect((await finish(agent, last.id)).next).toBeNull()

    const archived = await createTask(agent, { title: 'Old habit', due, repeat: MONDAYS })
    const body = { status: 'completed', archived: true }
    expect((await change(agent, archived.id, body)).next).toBeNull()
  })

  it('adds only one when it is finished twice, even at the same moment', async () => {
    const agent = await student()
    const { id } = await createTask(agent, {
      title: 'Lab report',
      due: { date: '2026-12-21' },
      repeat: MONDAYS,
    })
    const saved = await Promise.all([finish(agent, id), finish(agent, id), finish(agent, id)])
    expect(saved.filter(({ next }) => next)).toHaveLength(1)
    await finish(agent, id)
    expect(await openTasks(agent)).toHaveLength(1)
  })
})

describe('reopening a repeating task', () => {
  const start = async () => {
    const agent = await student()
    const { id } = await createTask(agent, {
      title: 'Lab report',
      due: { date: '2026-12-21' },
      repeat: MONDAYS,
      subtasks: [{ title: 'Graphs' }],
    })
    const { next } = await finish(agent, id)
    if (!next) throw new Error('No next task')
    return { agent, id, next }
  }

  it('takes the next one back, and finishing it again adds it again', async () => {
    const { agent, id } = await start()
    await change(agent, id, { status: 'todo' })
    expect((await openTasks(agent)).map((task) => task.id)).toEqual([id])
    expect((await finish(agent, id)).next?.due?.date).toBe('2026-12-28')
    expect(await openTasks(agent)).toHaveLength(1)
  })

  it('keeps a next one that was worked on, which then carries the repeat alone', async () => {
    const { agent, id, next } = await start()
    const path = `/api/tasks/${next.id}/subtasks/${next.subtasks[0]?.id}`
    expect((await agent.patch(path).send({ isCompleted: true })).status).toBe(200)

    expect((await change(agent, id, { status: 'todo' })).task).toMatchObject({ repeat: null })
    expect((await finish(agent, id)).next).toBeNull()
    expect((await openTasks(agent)).map((task) => task.id)).toEqual([next.id])
  })

  it('leaves the next one alone when the finished one is deleted', async () => {
    const { agent, id, next } = await start()
    expect((await agent.delete(`/api/tasks/${id}`)).status).toBe(204)
    expect((await finish(agent, next.id)).next?.due?.date).toBe('2027-01-04')
  })

  it('is closed to other people', async () => {
    const { id } = await start()
    const { agent: other } = await signUp(app)
    expect((await other.patch(`/api/tasks/${id}`).send({ status: 'todo' })).status).toBe(404)
  })
})
