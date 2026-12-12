import request from 'supertest'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import {
  type AcademicItemJson,
  type Agent,
  createItem,
  createSubject,
  errorOf,
  itemOf,
  resetDatabase,
  signUp,
} from './helpers.js'

const app = createApp({ rateLimits: false })

const BASE = '/api/academic-items'
const list = async (agent: Agent, query = '') => {
  const res = await agent.get(`${BASE}${query}`)
  if (res.status !== 200) throw new Error(`Listing items failed: ${res.status} ${res.text}`)
  return res.body as { items: AcademicItemJson[]; total: number; limit: number; offset: number }
}
const titles = async (agent: Agent, query = '') =>
  (await list(agent, query)).items.map((item) => item.title)
const getItem = async (agent: Agent, id: string) => itemOf(await agent.get(`${BASE}/${id}`))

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

describe('creating academic items', () => {
  it('needs only a type and a title', async () => {
    const { agent } = await signUp(app)
    expect(await createItem(agent, { type: 'exam', title: ' Midterm ' })).toMatchObject({
      type: 'exam',
      title: 'Midterm',
      instructions: null,
      notes: null,
      status: 'todo',
      subject: null,
      due: null,
      isOverdue: false,
      submittedAt: null,
      completedAt: null,
      links: [],
    })
  })

  it('saves every field, with links in order', async () => {
    const { agent } = await signUp(app, { timeZone: 'Asia/Kolkata' })
    const subject = await createSubject(agent, 'DBMS')
    const created = await createItem(agent, {
      type: 'lab_record',
      title: 'Normalisation lab',
      subjectId: subject.id,
      instructions: 'Handwritten, 4 pages',
      notes: 'Ask about 3NF',
      status: 'in_progress',
      due: { date: '2030-01-15', time: '17:00' },
      links: [
        { title: 'Brief', url: 'https://example.edu/brief.pdf' },
        { url: 'http://example.edu/rubric?week=3' },
      ],
    })

    expect(created).toMatchObject({
      type: 'lab_record',
      subject: { name: 'DBMS' },
      instructions: 'Handwritten, 4 pages',
      notes: 'Ask about 3NF',
      status: 'in_progress',
      due: { date: '2030-01-15', time: '17:00', at: '2030-01-15T11:30:00.000Z' },
      links: [
        { title: 'Brief', url: 'https://example.edu/brief.pdf' },
        { title: null, url: 'http://example.edu/rubric?week=3' },
      ],
    })
    expect(await getItem(agent, created.id)).toEqual(created)
  })

  it('explains what to fix', async () => {
    const { agent } = await signUp(app)
    const res = await agent.post(BASE).send({
      type: 'quiz',
      status: 'done',
      subjectId: 'dbms',
      due: { date: '2026-13-01' },
    })
    expect(res.status).toBe(400)
    expect(errorOf(res).details).toEqual({
      type: ['Use one of: assignment, exam, project, lab_record, practical.'],
      title: ['Give it a title.'],
      status: ['Use one of: todo, in_progress, submitted, completed.'],
      subjectId: ['Choose one of your subjects.'],
      due: ['Use a real date written like 2026-12-31, between 2000 and 2100.'],
    })
  })

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    ' javascript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'file:///etc/passwd',
    '//example.edu',
    'example.edu/brief',
  ])('refuses a link that is not a web address: %j', async (url) => {
    const { agent } = await signUp(app)
    const res = await agent.post(BASE).send({ type: 'project', title: 'A', links: [{ url }] })
    expect(res.status).toBe(400)
    expect(errorOf(res).details).toEqual({
      links: ['Use a full web address starting with https:// or http://.'],
    })
  })
})

describe('updating academic items', () => {
  it('changes only the fields sent', async () => {
    const { agent } = await signUp(app)
    const item = await createItem(agent, {
      title: 'Essay',
      notes: 'Draft first',
      due: { date: '2030-01-15' },
      links: [{ url: 'https://example.edu/a' }],
    })
    const res = await agent.patch(`${BASE}/${item.id}`).send({ title: 'Final essay' })
    expect({ ...itemOf(res), updatedAt: null }).toEqual({
      ...item,
      title: 'Final essay',
      updatedAt: null,
    })
  })

  it('replaces the links, and clears fields with null', async () => {
    const { agent } = await signUp(app)
    const item = await createItem(agent, {
      title: 'Essay',
      notes: 'Draft first',
      due: { date: '2030-01-15' },
      links: [{ url: 'https://example.edu/a' }, { url: 'https://example.edu/b' }],
    })
    const res = await agent.patch(`${BASE}/${item.id}`).send({
      notes: null,
      due: null,
      links: [{ url: 'https://example.edu/b' }, { url: 'https://example.edu/c' }],
    })
    expect(itemOf(res)).toMatchObject({ notes: null, due: null })
    expect(itemOf(res).links.map((link) => link.url)).toEqual([
      'https://example.edu/b',
      'https://example.edu/c',
    ])
    expect(await prisma.academicLink.count()).toBe(2)
  })

  it('tracks handing in, finishing and reopening', async () => {
    setNow('2026-12-14T10:00:00Z')
    const { agent } = await signUp(app)
    const { id } = await createItem(agent, { title: 'Essay' })
    const move = async (status: string) =>
      itemOf(await agent.patch(`${BASE}/${id}`).send({ status }))

    const submittedAt = '2026-12-14T10:00:00.000Z'
    expect(await move('submitted')).toMatchObject({ submittedAt, completedAt: null })
    vi.setSystemTime(new Date('2026-12-14T10:05:00Z'))
    expect(await move('completed')).toMatchObject({
      submittedAt,
      completedAt: '2026-12-14T10:05:00.000Z',
    })
    expect(await move('todo')).toMatchObject({ submittedAt: null, completedAt: null })
  })

  it("won't mark an exam as submitted, however it is asked", async () => {
    const { agent } = await signUp(app)
    const message = { status: ["An exam can't be submitted. Use completed instead."] }

    const create = await agent
      .post(BASE)
      .send({ type: 'exam', title: 'Midterm', status: 'submitted' })
    expect(create.status).toBe(400)
    expect(errorOf(create).details).toEqual(message)

    const exam = await createItem(agent, { type: 'exam', title: 'Midterm' })
    const submit = await agent.patch(`${BASE}/${exam.id}`).send({ status: 'submitted' })
    expect(errorOf(submit).details).toEqual(message)

    const essay = await createItem(agent, { title: 'Essay', status: 'submitted' })
    const convert = await agent.patch(`${BASE}/${essay.id}`).send({ type: 'exam' })
    expect(errorOf(convert).details).toEqual(message)
    await agent.patch(`${BASE}/${essay.id}`).send({ type: 'exam', status: 'completed' }).expect(200)
  })

  it('deletes an item with its links', async () => {
    const { agent } = await signUp(app)
    const item = await createItem(agent, {
      title: 'Essay',
      links: [{ url: 'https://example.edu/a' }],
    })
    await agent.delete(`${BASE}/${item.id}`).expect(204)
    expect((await agent.get(`${BASE}/${item.id}`)).status).toBe(404)
    expect(await prisma.academicLink.count()).toBe(0)
  })
})

describe('listing academic items', () => {
  it('filters by type, status, subject and text', async () => {
    const { agent } = await signUp(app)
    const dbms = await createSubject(agent, 'DBMS')
    await createItem(agent, { title: 'Essay', instructions: 'Cite 100% of sources' })
    await createItem(agent, { type: 'exam', title: 'Midterm', subjectId: dbms.id })
    await createItem(agent, { type: 'project', title: 'App', status: 'submitted', notes: 'Viva' })

    expect(await titles(agent, '?type=exam,project')).toEqual(['Midterm', 'App'])
    expect(await titles(agent, '?status=submitted')).toEqual(['App'])
    expect(await titles(agent, `?subjectId=${dbms.id}`)).toEqual(['Midterm'])
    expect(await titles(agent, '?subjectId=none')).toEqual(['Essay', 'App'])
    expect(await titles(agent, '?q=viva')).toEqual(['App'])
    expect(await titles(agent, `?q=${encodeURIComponent('100%')}`)).toEqual(['Essay'])
    // An empty filter is no filter.
    expect(await titles(agent, '?type=&subjectId=&q=')).toHaveLength(3)
  })

  it('shows the completion history, newest first', async () => {
    setNow('2026-12-14T10:00:00Z')
    const { agent } = await signUp(app)
    await createItem(agent, { title: 'First', status: 'completed' })
    await createItem(agent, { title: 'Handed in', status: 'submitted' })
    vi.setSystemTime(new Date('2026-12-14T10:05:00Z'))
    await createItem(agent, { title: 'Second', status: 'completed' })
    await createItem(agent, { title: 'Open' })

    expect(await titles(agent, '?status=submitted,completed&sort=completed')).toEqual([
      'Second',
      'First',
      'Handed in',
    ])
  })

  it('pages through the list', async () => {
    const { agent } = await signUp(app)
    for (const title of ['A', 'B', 'C']) await createItem(agent, { title })
    const page = await list(agent, '?limit=2&offset=2')
    expect(page).toMatchObject({ total: 3, limit: 2, offset: 2 })
    expect(page.items.map((item) => item.title)).toEqual(['C'])
  })

  it('has today, upcoming and overdue views; a past exam is not overdue', async () => {
    setNow('2026-12-16T18:00:00Z') // 23:30 on Wednesday in India
    const { agent } = await signUp(app, { timeZone: 'Asia/Kolkata' })
    const add = (title: string, date: string, extra = {}) =>
      createItem(agent, { title, due: { date }, ...extra })
    await add('Late essay', '2026-12-15')
    await add('Late but handed in', '2026-12-15', { status: 'submitted' })
    const exam = await add('Past exam', '2026-12-15', { type: 'exam' })
    await add('Today', '2026-12-16')
    await add('Tomorrow', '2026-12-17')

    expect(await titles(agent, '?view=overdue')).toEqual(['Late essay'])
    expect(exam.isOverdue).toBe(false)
    expect(await titles(agent, '?view=today')).toEqual(['Today'])
    expect(await titles(agent, '?view=upcoming')).toEqual(['Tomorrow'])
  })
})

describe('time zones and privacy', () => {
  it('keeps date-only deadlines on their day when the time zone changes', async () => {
    const { agent } = await signUp(app, { timeZone: 'UTC' })
    const { id } = await createItem(agent, { title: 'Essay', due: { date: '2030-01-15' } })
    await agent.patch('/api/me').send({ timeZone: 'Asia/Kolkata' }).expect(200)
    expect((await getItem(agent, id)).due).toMatchObject({
      date: '2030-01-15',
      at: '2030-01-15T18:29:59.999Z',
    })
  })

  it('needs a signed-in user', async () => {
    expect((await request(app).get(BASE)).status).toBe(401)
  })

  it("keeps people out of each other's coursework and subjects", async () => {
    const owner = (await signUp(app)).agent
    const other = (await signUp(app)).agent
    const subject = await createSubject(owner, 'Private')
    const item = await createItem(owner, { title: 'Secret', subjectId: subject.id })
    const url = `${BASE}/${item.id}`

    expect((await list(other)).total).toBe(0)
    expect((await list(other, `?subjectId=${subject.id}`)).total).toBe(0)
    expect((await other.get(url)).status).toBe(404)
    expect((await other.patch(url).send({ title: 'Mine now' })).status).toBe(404)
    expect((await other.delete(url)).status).toBe(404)

    const borrowed = { subjectId: ['Choose one of your subjects.'] }
    const create = await other.post(BASE).send({ type: 'exam', title: 'A', subjectId: subject.id })
    expect(errorOf(create).details).toEqual(borrowed)
    const mine = await createItem(other, { title: 'Mine' })
    const move = await other.patch(`${BASE}/${mine.id}`).send({ subjectId: subject.id })
    expect(errorOf(move).details).toEqual(borrowed)

    expect(await getItem(owner, item.id)).toEqual(item)
  })
})
