import request from 'supertest'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import {
  type Agent,
  type SubtaskJson,
  type TaskJson,
  createCategory,
  createTask,
  errorOf,
  listTasks,
  resetDatabase,
  signUp,
  taskOf,
} from './helpers.js'

const app = createApp({ rateLimits: false })

const titles = async (agent: Agent, query = '') =>
  (await listTasks(agent, query)).tasks.map((task) => task.title)
const getTask = async (agent: Agent, id: string) => taskOf(await agent.get(`/api/tasks/${id}`))

/** Freezes the clock. Call it before signing up, so the session starts at that moment. */
const setNow = (iso: string) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(iso))
}

beforeEach(resetDatabase)
afterEach(() => {
  vi.useRealTimers()
})
afterAll(async () => {
  await prisma.$disconnect()
})

describe('creating a task', () => {
  it('needs only a title', async () => {
    const { agent } = await signUp(app)

    expect(await createTask(agent, { title: '  Revise chapter 3 ' })).toMatchObject({
      title: 'Revise chapter 3',
      description: null,
      status: 'todo',
      priority: 'medium',
      category: null,
      due: null,
      isOverdue: false,
      completedAt: null,
      archived: false,
      subtasks: [],
    })
  })

  it('saves every field and its subtasks in order', async () => {
    const { agent } = await signUp(app, { timeZone: 'Asia/Kolkata' })
    const category = await createCategory(agent, 'Labs')

    const created = await createTask(agent, {
      title: 'Lab report',
      description: 'Include the graphs',
      status: 'in_progress',
      priority: 'urgent',
      categoryId: category.id,
      due: { date: '2030-01-15', time: '18:30' },
      subtasks: [{ title: 'Plot data' }, { title: 'Write intro', isCompleted: true }],
    })

    expect(created).toMatchObject({
      description: 'Include the graphs',
      status: 'in_progress',
      priority: 'urgent',
      category: { name: 'Labs' },
      due: { date: '2030-01-15', time: '18:30', at: '2030-01-15T13:00:00.000Z' },
      subtasks: [
        { title: 'Plot data', isCompleted: false, position: 0 },
        { title: 'Write intro', isCompleted: true, position: 1 },
      ],
    })
    expect(await getTask(agent, created.id)).toEqual(created)
  })

  it('explains what to fix', async () => {
    const { agent } = await signUp(app)

    const res = await agent.post('/api/tasks').send({
      title: ' ',
      status: 'doing',
      priority: 'huge',
      categoryId: 'labs',
      due: { date: '2026-02-30' },
    })

    expect(res.status).toBe(400)
    expect(errorOf(res).details).toEqual({
      title: ['Give the task a title.'],
      status: ['Use one of: todo, in_progress, completed.'],
      priority: ['Use one of: low, medium, high, urgent.'],
      categoryId: ['Choose one of your categories.'],
      due: ['Use a real date written like 2026-12-31, between 2000 and 2100.'],
    })
    expect(await prisma.task.count()).toBe(0)
  })
})

describe('updating a task', () => {
  it('changes only the fields sent', async () => {
    const { agent } = await signUp(app)
    const task = await createTask(agent, {
      title: 'Essay',
      description: 'Draft first',
      due: { date: '2030-01-15' },
      subtasks: [{ title: 'Outline' }],
    })

    const res = await agent.patch(`/api/tasks/${task.id}`).send({ priority: 'high' })

    expect(res.status).toBe(200)
    expect({ ...taskOf(res), updatedAt: null }).toEqual({
      ...task,
      priority: 'high',
      updatedAt: null,
    })
  })

  it('clears the description, category and due date with null', async () => {
    const { agent } = await signUp(app)
    const category = await createCategory(agent, 'Labs')
    const task = await createTask(agent, {
      title: 'Essay',
      description: 'Draft first',
      categoryId: category.id,
      due: { date: '2030-01-15', time: '09:00' },
    })

    const res = await agent
      .patch(`/api/tasks/${task.id}`)
      .send({ description: null, categoryId: null, due: null })

    expect(taskOf(res)).toMatchObject({ description: null, category: null, due: null })
  })

  it('rejects an empty update', async () => {
    const { agent } = await signUp(app)
    const task = await createTask(agent, { title: 'Essay' })
    expect((await agent.patch(`/api/tasks/${task.id}`).send({})).status).toBe(400)
  })
})

describe('task status', () => {
  it('sets completedAt on completion and clears it when reopened', async () => {
    const { agent } = await signUp(app)
    const { id } = await createTask(agent, { title: 'Essay' })
    const move = async (status: string) =>
      taskOf(await agent.patch(`/api/tasks/${id}`).send({ status }))

    expect((await move('in_progress')).completedAt).toBeNull()
    expect((await move('completed')).completedAt).not.toBeNull()
    expect((await move('todo')).completedAt).toBeNull()
  })

  it('keeps the first completion time when completed twice', async () => {
    setNow('2026-12-16T04:30:00Z')
    const { agent } = await signUp(app)
    const { id } = await createTask(agent, { title: 'Essay', status: 'completed' })

    vi.setSystemTime(new Date('2026-12-16T04:35:00Z'))
    const again = await agent.patch(`/api/tasks/${id}`).send({ status: 'completed', title: 'E' })

    expect(taskOf(again).completedAt).toBe('2026-12-16T04:30:00.000Z')
  })
})

describe('archiving and deleting', () => {
  it('hides an archived task from lists until it is restored', async () => {
    const { agent } = await signUp(app)
    const task = await createTask(agent, { title: 'Essay', status: 'in_progress' })
    const archive = (archived: boolean) => agent.patch(`/api/tasks/${task.id}`).send({ archived })

    expect(taskOf(await archive(true)).archived).toBe(true)
    expect(await titles(agent)).toEqual([])
    expect(await titles(agent, '?archived=true')).toEqual(['Essay'])

    expect(taskOf(await archive(false))).toMatchObject({ archived: false, status: 'in_progress' })
    expect(await titles(agent)).toEqual(['Essay'])
  })

  it('deletes a task together with its subtasks', async () => {
    const { agent } = await signUp(app)
    const { id } = await createTask(agent, { title: 'Essay', subtasks: [{ title: 'Outline' }] })

    await agent.delete(`/api/tasks/${id}`).expect(204)

    expect((await agent.get(`/api/tasks/${id}`)).status).toBe(404)
    expect((await agent.delete(`/api/tasks/${id}`)).status).toBe(404)
    expect(await prisma.subtask.count()).toBe(0)
  })
})

describe('subtasks', () => {
  it('can be added, ticked off, renamed, reordered and deleted', async () => {
    const { agent } = await signUp(app)
    const { id } = await createTask(agent, { title: 'Essay', subtasks: [{ title: 'Outline' }] })
    const base = `/api/tasks/${id}/subtasks`

    const added = await agent.post(base).send({ title: 'Draft' })
    expect(added.status).toBe(201)
    const draft = (added.body as { subtask: SubtaskJson }).subtask
    expect(draft).toMatchObject({ title: 'Draft', isCompleted: false, position: 1 })

    await agent.patch(`${base}/${draft.id}`).send({ isCompleted: true }).expect(200)
    await agent.patch(`${base}/${draft.id}`).send({ title: 'First draft' }).expect(200)

    const outline = (await getTask(agent, id)).subtasks[0]
    await agent
      .put(`${base}/order`)
      .send({ ids: [draft.id, outline?.id] })
      .expect(200)
    expect((await getTask(agent, id)).subtasks).toMatchObject([
      { title: 'First draft', isCompleted: true },
      { title: 'Outline', isCompleted: false },
    ])
    expect((await agent.put(`${base}/order`).send({ ids: [draft.id] })).status).toBe(400)

    await agent.delete(`${base}/${draft.id}`).expect(204)
    expect((await getTask(agent, id)).subtasks).toMatchObject([{ title: 'Outline' }])
  })

  it('stop at 50 per task', async () => {
    const { agent } = await signUp(app)
    const many = (count: number) =>
      Array.from({ length: count }, (_, i) => ({ title: `Step ${i + 1}` }))

    const tooMany = await agent.post('/api/tasks').send({ title: 'Big', subtasks: many(51) })
    expect(tooMany.status).toBe(400)
    const { id } = await createTask(agent, { title: 'Big', subtasks: many(50) })
    const extra = await agent.post(`/api/tasks/${id}/subtasks`).send({ title: 'One more' })
    expect(extra.status).toBe(409)
    expect(errorOf(extra).code).toBe('LIMIT_REACHED')
  })

  it("can't be reached through a different task", async () => {
    const { agent } = await signUp(app)
    const essay = await createTask(agent, { title: 'Essay', subtasks: [{ title: 'Outline' }] })
    const other = await createTask(agent, { title: 'Other' })

    const url = `/api/tasks/${other.id}/subtasks/${essay.subtasks[0]?.id}`
    expect((await agent.patch(url).send({ isCompleted: true })).status).toBe(404)
    expect((await agent.delete(url)).status).toBe(404)
  })
})

describe('filtering, searching and sorting', () => {
  let agent: Agent
  let labsId: string

  beforeEach(async () => {
    agent = (await signUp(app)).agent
    labsId = (await createCategory(agent, 'Labs')).id
    await createTask(agent, { title: 'No date', priority: 'urgent' })
    await createTask(agent, {
      title: 'Later',
      priority: 'low',
      due: { date: '2030-03-01' },
      status: 'completed',
    })
    await createTask(agent, {
      title: 'Sooner',
      priority: 'high',
      due: { date: '2030-01-10' },
      categoryId: labsId,
      description: 'Titration results',
    })
    await createTask(agent, {
      title: 'Sooner, with a time',
      priority: 'low',
      due: { date: '2030-01-10', time: '09:00' },
      status: 'in_progress',
    })
  })

  it('sorts by due date, undated tasks last', async () => {
    const byDue = ['Sooner, with a time', 'Sooner', 'Later', 'No date']
    expect(await titles(agent)).toEqual(byDue)
    expect(await titles(agent, '?order=desc')).toEqual([
      'Later',
      'Sooner',
      'Sooner, with a time',
      'No date',
    ])
  })

  it('sorts by priority, most urgent first, then by due date', async () => {
    expect(await titles(agent, '?sort=priority')).toEqual([
      'No date',
      'Sooner',
      'Sooner, with a time',
      'Later',
    ])
  })

  it('filters by status, priority and category', async () => {
    expect(await titles(agent, '?status=todo')).toEqual(['Sooner', 'No date'])
    expect(await titles(agent, '?status=in_progress,completed')).toEqual([
      'Sooner, with a time',
      'Later',
    ])
    expect(await titles(agent, '?status=in_progress&status=completed')).toHaveLength(2)
    expect(await titles(agent, '?priority=low&status=completed')).toEqual(['Later'])
    expect(await titles(agent, `?categoryId=${labsId}`)).toEqual(['Sooner'])
    expect(await titles(agent, '?categoryId=none')).toHaveLength(3)
    expect(await titles(agent, `?categoryId=none,${labsId}`)).toHaveLength(4)
  })

  it('filters by due date, including both ends', async () => {
    expect(await titles(agent, '?dueFrom=2030-01-10&dueTo=2030-01-10')).toHaveLength(2)
    expect(await titles(agent, '?dueFrom=2030-01-11')).toEqual(['Later'])
    expect(await titles(agent, '?dueTo=2030-01-09')).toEqual([])
  })

  it('searches titles and descriptions, ignoring case', async () => {
    expect(await titles(agent, '?q=SOONER')).toHaveLength(2)
    expect(await titles(agent, '?q=titration')).toEqual(['Sooner'])
  })

  it('treats % and _ in a search as ordinary characters', async () => {
    await createTask(agent, { title: 'Get 100% in the quiz' })
    await createTask(agent, { title: 'Rename my_file' })

    expect(await titles(agent, `?q=${encodeURIComponent('%')}`)).toEqual(['Get 100% in the quiz'])
    expect(await titles(agent, '?q=_')).toEqual(['Rename my_file'])
  })

  it('pages through the list without repeating or skipping', async () => {
    const first = await listTasks(agent, '?limit=3')
    const second = await listTasks(agent, '?limit=3&offset=3')

    expect(first).toMatchObject({ total: 4, limit: 3, offset: 0 })
    expect(first.tasks).toHaveLength(3)
    expect(second.tasks).toHaveLength(1)
    const ids = [...first.tasks, ...second.tasks].map((task: TaskJson) => task.id)
    expect(new Set(ids).size).toBe(4)
  })

  it('explains a filter it does not understand', async () => {
    const res = await agent.get(
      '/api/tasks?status=doing&view=someday&limit=500&dueFrom=2030-02-01&dueTo=2030-01-01',
    )
    expect(res.status).toBe(400)
    expect(errorOf(res).details).toMatchObject({
      status: ['Use one of: todo, in_progress, completed.'],
      view: ['Use one of: today, upcoming, overdue.'],
    })
  })
})

describe('today, upcoming and overdue', () => {
  // 23:30 on Wednesday 16 December in India, still 18:00 that day in UTC.
  const NOW = '2026-12-16T18:00:00Z'

  async function seed() {
    setNow(NOW)
    const { agent } = await signUp(app, { timeZone: 'Asia/Kolkata' })
    const add = (title: string, date: string, time?: string, status = 'todo') =>
      createTask(agent, { title, status, due: { date, time } })
    await add('Yesterday', '2026-12-15')
    await add('Yesterday, done', '2026-12-15', undefined, 'completed')
    await add('Earlier today', '2026-12-16', '09:00')
    await add('Today', '2026-12-16')
    await add('Just after midnight', '2026-12-17', '00:15')
    await add('In 7 days', '2026-12-23')
    await add('In 8 days', '2026-12-24')
    await createTask(agent, { title: 'Undated' })
    return agent
  }

  it("follows the calendar in the person's time zone", async () => {
    const agent = await seed()

    expect(await titles(agent, '?view=today')).toEqual(['Earlier today', 'Today'])
    expect(await titles(agent, '?view=upcoming')).toEqual(['Just after midnight', 'In 7 days'])
    expect(await titles(agent, '?view=upcoming&days=1')).toEqual(['Just after midnight'])
    expect(await titles(agent, '?view=overdue')).toEqual(['Yesterday', 'Earlier today'])
  })

  it('makes a date-only task overdue at local midnight, not before', async () => {
    const agent = await seed()
    const today = (await listTasks(agent, '?view=today&q=Today')).tasks.find(
      (task) => task.title === 'Today',
    )
    expect(today?.isOverdue).toBe(false)

    vi.setSystemTime(new Date('2026-12-16T18:30:00Z')) // midnight in India
    // Half an hour has passed, so the 15-minute access token needs renewing.
    await agent.post('/api/auth/refresh').expect(200)
    expect(await titles(agent, '?view=overdue')).toContain('Today')
    expect(await titles(agent, '?view=today')).toEqual(['Just after midnight'])
  })
})

describe('changing time zone', () => {
  it('keeps date-only tasks on their day and timed tasks at their moment', async () => {
    const { agent } = await signUp(app, { timeZone: 'UTC' })
    const dateOnly = await createTask(agent, { title: 'A', due: { date: '2030-01-15' } })
    const timed = await createTask(agent, {
      title: 'B',
      due: { date: '2030-01-15', time: '20:00' },
    })

    await agent.patch('/api/me').send({ timeZone: 'Asia/Kolkata' }).expect(200)

    expect((await getTask(agent, dateOnly.id)).due).toEqual({
      date: '2030-01-15',
      time: null,
      at: '2030-01-15T18:29:59.999Z',
    })
    expect((await getTask(agent, timed.id)).due).toEqual({
      date: '2030-01-16',
      time: '01:30',
      at: timed.due?.at,
    })
  })

  it('does the same when onboarding sets the time zone', async () => {
    const { agent } = await signUp(app)
    const { id } = await createTask(agent, { title: 'A', due: { date: '2030-01-15' } })

    // Eastwards from UTC, the end of the day would otherwise slip to the next date.
    await agent.post('/api/me/onboarding').send({ timeZone: 'Asia/Kolkata' }).expect(200)

    expect((await getTask(agent, id)).due?.date).toBe('2030-01-15')
  })
})

describe('privacy', () => {
  it('needs a signed-in user', async () => {
    expect((await request(app).get('/api/tasks')).status).toBe(401)
    expect((await request(app).post('/api/tasks').send({ title: 'A' })).status).toBe(401)
  })

  it("keeps people out of each other's tasks, subtasks and categories", async () => {
    const owner = await signUp(app)
    const other = (await signUp(app)).agent
    const category = await createCategory(owner.agent, 'Private')
    const task = await createTask(owner.agent, {
      title: 'Secret',
      subtasks: [{ title: 'Hidden' }],
    })
    const url = `/api/tasks/${task.id}`
    const subtaskUrl = `${url}/subtasks/${task.subtasks[0]?.id}`

    expect(await titles(other)).toEqual([])
    expect(await titles(other, '?q=secret')).toEqual([])
    const attempts = [
      await other.get(url),
      await other.patch(url).send({ title: 'Mine now' }),
      await other.delete(url),
      await other.post(`${url}/subtasks`).send({ title: 'Mine' }),
      await other.patch(subtaskUrl).send({ isCompleted: true }),
      await other.delete(subtaskUrl),
      await other.put(`${url}/subtasks/order`).send({ ids: [task.subtasks[0]?.id] }),
    ]
    expect(attempts.map((res) => res.status)).toEqual(attempts.map(() => 404))

    const borrow = await other.post('/api/tasks').send({ title: 'A', categoryId: category.id })
    expect(borrow.status).toBe(400)
    expect(errorOf(borrow).details).toEqual({ categoryId: ['Choose one of your categories.'] })

    expect(await getTask(owner.agent, task.id)).toEqual(task)
  })

  it('answers 404, not an error, for an id that is not an id', async () => {
    const { agent } = await signUp(app)
    expect((await agent.get('/api/tasks/not-an-id')).status).toBe(404)
  })
})
