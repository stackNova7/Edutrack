import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import { type Agent, errorOf, resetDatabase, signUp } from './helpers.js'

const app = createApp({ rateLimits: false })

interface Milestone {
  id: string
  title: string
  isCompleted: boolean
  position: number
}

interface Goal {
  id: string
  title: string
  period: { kind: string; month?: string; semesterId?: string; startsOn: string; endsOn: string }
  measure: { kind: string; target?: number; current?: number; unit?: string | null }
  milestones: Milestone[]
  progress: { done: number; total: number; percent: number }
  status: string
}

interface Semester {
  id: string
  name: string
  startsOn: string
  endsOn: string
  goalCount: number
}

// 23:30 on Wednesday 16 December in India, still 18:00 that day in UTC.
const NOW = new Date('2026-12-16T18:00:00Z')

const goalOf = (res: { body: unknown }) => (res.body as { goal: Goal }).goal
const semesterOf = (res: { body: unknown }) => (res.body as { semester: Semester }).semester

const student = async () => (await signUp(app, { timeZone: 'Asia/Kolkata' })).agent

async function addGoal(agent: Agent, input: Record<string, unknown>) {
  const res = await agent.post('/api/goals').send(input)
  if (res.status !== 201) throw new Error(`Adding a goal failed: ${res.status} ${res.text}`)
  return goalOf(res)
}

async function addSemester(agent: Agent, input: Record<string, unknown> = {}) {
  const res = await agent
    .post('/api/semesters')
    .send({ name: 'Spring 2027', startsOn: '2027-01-04', endsOn: '2027-05-21', ...input })
  if (res.status !== 201) throw new Error(`Adding a semester failed: ${res.status} ${res.text}`)
  return semesterOf(res)
}

async function goals(agent: Agent) {
  const res = await agent.get('/api/goals')
  if (res.status !== 200) throw new Error(`Goals failed: ${res.status} ${res.text}`)
  return res.body as { today: string; goals: Goal[] }
}

async function details(
  agent: Agent,
  path: string,
  input: Record<string, unknown>,
  method = 'post',
) {
  const res = await (method === 'post' ? agent.post(path) : agent.patch(path)).send(input)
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

describe('semesters', () => {
  it('are named and dated once, and listed in order', async () => {
    const agent = await student()
    await addSemester(agent)
    const autumn = await addSemester(agent, {
      name: ' Autumn 2026 ',
      startsOn: '2026-08-03',
      endsOn: '2026-12-18',
    })
    expect(autumn).toEqual({
      id: autumn.id,
      name: 'Autumn 2026',
      startsOn: '2026-08-03',
      endsOn: '2026-12-18',
      goalCount: 0,
    })
    const res = await agent.get('/api/semesters')
    expect((res.body as { semesters: Semester[] }).semesters.map(({ name }) => name)).toEqual([
      'Autumn 2026',
      'Spring 2027',
    ])
  })

  it('end on or after they start, within a year, with a name of their own', async () => {
    const agent = await student()
    const path = '/api/semesters'
    const spring = { name: 'Spring', startsOn: '2027-01-04' }
    expect(await details(agent, path, { ...spring, endsOn: '2027-01-03' })).toHaveProperty('endsOn')
    expect(await details(agent, path, { ...spring, endsOn: '2028-02-01' })).toHaveProperty('endsOn')
    expect(
      await details(agent, path, { ...spring, name: ' ', endsOn: '2027-05-01' }),
    ).toHaveProperty('name')
    const saved = await addSemester(agent)
    expect(
      await details(agent, path, { ...spring, name: 'Spring 2027', endsOn: '2027-05-01' }),
    ).toHaveProperty('name')

    // A change is checked against the dates already saved.
    expect(
      await details(agent, `${path}/${saved.id}`, { endsOn: '2027-01-01' }, 'patch'),
    ).toHaveProperty('endsOn')
    const moved = await agent.patch(`${path}/${saved.id}`).send({ startsOn: '2027-01-11' })
    expect(semesterOf(moved)).toMatchObject({ startsOn: '2027-01-11', endsOn: '2027-05-21' })
  })

  it('are kept while goals use them', async () => {
    const agent = await student()
    const spring = await addSemester(agent)
    const goal = await addGoal(agent, { title: 'Pass every exam', semesterId: spring.id })

    const refused = await agent.delete(`/api/semesters/${spring.id}`)
    expect(refused.status).toBe(409)
    expect(errorOf(refused)).toMatchObject({ code: 'IN_USE' })
    expect(errorOf(refused).message).toContain('its goal')
    const listed = await agent.get('/api/semesters')
    expect((listed.body as { semesters: Semester[] }).semesters[0]?.goalCount).toBe(1)

    await agent.patch(`/api/goals/${goal.id}`).send({ month: '2027-01' })
    expect((await agent.delete(`/api/semesters/${spring.id}`)).status).toBe(204)
    expect((await agent.delete(`/api/semesters/${spring.id}`)).status).toBe(404)
  })

  it('belong to one person', async () => {
    const owner = await student()
    const spring = await addSemester(owner)
    const other = await student()
    expect((await other.patch(`/api/semesters/${spring.id}`).send({ name: 'Mine' })).status).toBe(
      404,
    )
    expect((await other.delete(`/api/semesters/${spring.id}`)).status).toBe(404)
    expect(
      await details(other, '/api/goals', { title: 'Borrowed', semesterId: spring.id }),
    ).toHaveProperty('semesterId')
  })
})

describe('adding goals', () => {
  it('saves one for a month with milestones', async () => {
    const agent = await student()
    const goal = await addGoal(agent, {
      title: ' Finish the robotics project ',
      month: '2026-12',
      milestones: ['Order parts', 'Build the arm'],
    })
    expect(goal).toMatchObject({
      title: 'Finish the robotics project',
      period: { kind: 'month', month: '2026-12', startsOn: '2026-12-01', endsOn: '2026-12-31' },
      measure: { kind: 'milestones' },
      milestones: [
        { title: 'Order parts', isCompleted: false, position: 0 },
        { title: 'Build the arm', isCompleted: false, position: 1 },
      ],
      progress: { done: 0, total: 2, percent: 0 },
      status: 'active',
    })
  })

  it('saves one for a semester with a number to reach', async () => {
    const agent = await student()
    const spring = await addSemester(agent)
    const goal = await addGoal(agent, {
      title: 'Read books',
      semesterId: spring.id,
      target: 12,
      unit: 'books',
    })
    expect(goal).toMatchObject({
      period: {
        kind: 'semester',
        semesterId: spring.id,
        name: 'Spring 2027',
        endsOn: '2027-05-21',
      },
      measure: { kind: 'number', target: 12, current: 0, unit: 'books' },
      milestones: [],
      progress: { done: 0, total: 12, percent: 0 },
      status: 'upcoming',
    })
  })

  it('needs a title, one period and one way to measure', async () => {
    const agent = await student()
    const path = '/api/goals'
    expect(await details(agent, path, { title: ' ', month: '2026-12' })).toHaveProperty('title')
    expect(await details(agent, path, { title: 'Read' })).toHaveProperty('month')
    expect(await details(agent, path, { title: 'Read', month: '2026-13' })).toHaveProperty('month')
    const spring = await addSemester(agent)
    expect(
      await details(agent, path, { title: 'Read', month: '2026-12', semesterId: spring.id }),
    ).toHaveProperty('month')
    expect(
      await details(agent, path, { title: 'Read', month: '2026-12', target: 0 }),
    ).toHaveProperty('target')
    expect(
      await details(agent, path, { title: 'Read', month: '2026-12', target: 5, milestones: ['a'] }),
    ).toHaveProperty('milestones')
    expect(
      await details(agent, path, { title: 'Read', month: '2026-12', unit: 'books' }),
    ).toHaveProperty('target')
  })

  it('stops at 100 goals', async () => {
    const agent = await student()
    const { id: userId } = await prisma.user.findFirstOrThrow()
    await prisma.goal.createMany({
      data: Array.from({ length: 100 }, (_, index) => ({
        userId,
        title: `Goal ${index}`,
        month: new Date('2026-12-01'),
      })),
    })
    const res = await agent.post('/api/goals').send({ title: 'One more', month: '2026-12' })
    expect(res.status).toBe(409)
    expect(errorOf(res).code).toBe('LIMIT_REACHED')
  })
})

describe('progress', () => {
  it('counts a number, rounded to cents and capped at the target', async () => {
    const agent = await student()
    const run = await addGoal(agent, { title: 'Run', month: '2026-12', target: 40, unit: 'km' })
    const half = await agent.patch(`/api/goals/${run.id}`).send({ current: 20.004 })
    expect(goalOf(half)).toMatchObject({
      measure: { current: 20 },
      progress: { done: 20, total: 40, percent: 50 },
      status: 'active',
    })
    const beyond = await agent.patch(`/api/goals/${run.id}`).send({ current: 45.5 })
    expect(goalOf(beyond)).toMatchObject({ progress: { percent: 100 }, status: 'reached' })
    const lowered = await agent.patch(`/api/goals/${run.id}`).send({ target: 50, unit: '' })
    expect(goalOf(lowered)).toMatchObject({
      measure: { target: 50, current: 45.5, unit: null },
      progress: { percent: 91 },
      status: 'active',
    })
  })

  it('counts milestones that are done, and nothing without any', async () => {
    const agent = await student()
    const goal = await addGoal(agent, { title: 'Project', month: '2026-12' })
    expect(goal.progress).toEqual({ done: 0, total: 0, percent: 0 })

    const path = `/api/goals/${goal.id}/milestones`
    const first = (await agent.post(path).send({ title: 'Plan' })).body as { milestone: Milestone }
    await agent.post(path).send({ title: 'Build' })
    await agent.post(path).send({ title: 'Test' })
    await agent.patch(`${path}/${first.milestone.id}`).send({ isCompleted: true })
    const [saved] = (await goals(agent)).goals
    expect(saved).toMatchObject({ progress: { done: 1, total: 3, percent: 33 }, status: 'active' })
  })

  it('says a goal ended with what it reached, never that it failed', async () => {
    const agent = await student()
    const november = await addGoal(agent, {
      title: 'Revise',
      month: '2026-11',
      target: 10,
      current: 6,
    })
    expect(november).toMatchObject({ status: 'ended', progress: { percent: 60 } })
    const reached = await addGoal(agent, { title: 'Done', month: '2026-11', target: 1, current: 1 })
    expect(reached.status).toBe('reached')
    const next = await addGoal(agent, { title: 'Later', month: '2027-01', milestones: ['a'] })
    expect(next.status).toBe('upcoming')
  })

  it('lists goals by when their period starts', async () => {
    const agent = await student()
    const spring = await addSemester(agent)
    await addGoal(agent, { title: 'Spring', semesterId: spring.id })
    await addGoal(agent, { title: 'December', month: '2026-12' })
    await addGoal(agent, { title: 'November', month: '2026-11' })
    const list = await goals(agent)
    expect(list.today).toBe('2026-12-16')
    expect(list.goals.map(({ title }) => title)).toEqual(['November', 'December', 'Spring'])
  })
})

describe('changing goals', () => {
  it('moves a goal between a month and a semester', async () => {
    const agent = await student()
    const spring = await addSemester(agent)
    const goal = await addGoal(agent, { title: 'Read', month: '2026-12' })
    const moved = await agent.patch(`/api/goals/${goal.id}`).send({ semesterId: spring.id })
    expect(goalOf(moved).period).toMatchObject({ kind: 'semester', semesterId: spring.id })
    const back = await agent.patch(`/api/goals/${goal.id}`).send({ month: '2027-02' })
    expect(goalOf(back).period).toMatchObject({ kind: 'month', month: '2027-02' })
  })

  it('keeps the way a goal is measured', async () => {
    const agent = await student()
    const project = await addGoal(agent, { title: 'Project', month: '2026-12' })
    expect(await details(agent, `/api/goals/${project.id}`, { target: 5 }, 'patch')).toHaveProperty(
      'target',
    )

    const books = await addGoal(agent, { title: 'Books', month: '2026-12', target: 5 })
    const res = await agent.post(`/api/goals/${books.id}/milestones`).send({ title: 'One' })
    expect(res.status).toBe(409)
    expect(errorOf(res).code).toBe('MEASURED_BY_NUMBER')
  })

  it('reorders, renames and removes milestones', async () => {
    const agent = await student()
    const goal = await addGoal(agent, {
      title: 'Project',
      month: '2026-12',
      milestones: ['A', 'B', 'C'],
    })
    const path = `/api/goals/${goal.id}/milestones`
    const [a, b, c] = goal.milestones.map(({ id }) => id)
    const order = await agent.put(`${path}/order`).send({ ids: [c, a, b] })
    expect(
      (order.body as { milestones: Milestone[] }).milestones.map(({ title }) => title),
    ).toEqual(['C', 'A', 'B'])
    expect((await agent.put(`${path}/order`).send({ ids: [a, b] })).status).toBe(400)

    const renamed = await agent.patch(`${path}/${a}`).send({ title: 'First' })
    expect((renamed.body as { milestone: Milestone }).milestone.title).toBe('First')
    expect((await agent.delete(`${path}/${b}`)).status).toBe(204)
    expect((await agent.delete(`${path}/${b}`)).status).toBe(404)
    const [saved] = (await goals(agent)).goals
    expect(saved?.milestones.map(({ title }) => title)).toEqual(['C', 'First'])
  })

  it('deletes a goal with its milestones, for its owner only', async () => {
    const owner = await student()
    const goal = await addGoal(owner, { title: 'Project', month: '2026-12', milestones: ['A'] })
    const other = await student()
    expect((await other.patch(`/api/goals/${goal.id}`).send({ title: 'Mine' })).status).toBe(404)
    expect((await other.post(`/api/goals/${goal.id}/milestones`).send({ title: 'X' })).status).toBe(
      404,
    )
    expect((await other.delete(`/api/goals/${goal.id}`)).status).toBe(404)

    expect((await owner.delete(`/api/goals/${goal.id}`)).status).toBe(204)
    expect(await prisma.milestone.count()).toBe(0)
  })
})
