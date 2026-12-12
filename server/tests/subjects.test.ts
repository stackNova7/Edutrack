import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import {
  type Agent,
  createItem,
  createSubject,
  errorOf,
  itemOf,
  resetDatabase,
  signUp,
  type SubjectJson,
} from './helpers.js'

const app = createApp({ rateLimits: false })

const list = async (agent: Agent) =>
  ((await agent.get('/api/subjects')).body as { subjects: SubjectJson[] }).subjects
const names = async (agent: Agent) => (await list(agent)).map((subject) => subject.name)

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

describe('/api/subjects', () => {
  it('needs a signed-in user', async () => {
    expect((await request(app).get('/api/subjects')).status).toBe(401)
  })

  it('lists subjects from A to Z with the number of open items in each', async () => {
    const { agent } = await signUp(app)
    for (const name of ['Maths 10', 'physics', 'Maths 2', 'Chemistry']) {
      await createSubject(agent, name)
    }
    const maths = (await list(agent)).find((subject) => subject.name === 'Maths 2')
    for (const status of ['todo', 'in_progress', 'submitted', 'completed']) {
      await createItem(agent, { title: status, status, subjectId: maths?.id })
    }

    expect(await list(agent)).toMatchObject([
      { name: 'Chemistry', openItemCount: 0 },
      { name: 'Maths 2', openItemCount: 2 },
      { name: 'Maths 10', openItemCount: 0 },
      { name: 'physics', openItemCount: 0 },
    ])
  })

  it('saves and edits the semester and course, and clears them with null', async () => {
    const { agent } = await signUp(app)
    const created = await agent
      .post('/api/subjects')
      .send({ name: ' DBMS ', semester: 'Semester 3', courseLabel: 'B.Tech CSE' })
    expect(created.status).toBe(201)
    const { subject } = created.body as { subject: SubjectJson }
    expect(subject).toMatchObject({
      name: 'DBMS',
      semester: 'Semester 3',
      courseLabel: 'B.Tech CSE',
    })

    const url = `/api/subjects/${subject.id}`
    await agent.patch(url).send({ semester: null }).expect(200)
    expect(await list(agent)).toEqual([{ ...subject, semester: null }])
    expect((await agent.patch(url).send({})).status).toBe(400)
  })

  it('refuses a second subject with the same name, whatever its case', async () => {
    const { agent } = await signUp(app)
    const dbms = await createSubject(agent, 'DBMS')
    const maths = await createSubject(agent, 'Maths')

    const create = await agent.post('/api/subjects').send({ name: 'dbms' })
    expect(create.status).toBe(409)
    expect(errorOf(create).code).toBe('SUBJECT_EXISTS')
    expect((await agent.patch(`/api/subjects/${maths.id}`).send({ name: 'Dbms' })).status).toBe(409)
    await agent.patch(`/api/subjects/${dbms.id}`).send({ name: 'Dbms' }).expect(200)
  })

  it('keeps the coursework of a deleted subject, without a subject', async () => {
    const { agent } = await signUp(app)
    const dbms = await createSubject(agent, 'DBMS')
    const item = await createItem(agent, { title: 'ER diagram', subjectId: dbms.id })
    expect(item.subject).toEqual({ id: dbms.id, name: 'DBMS' })

    await agent.delete(`/api/subjects/${dbms.id}`).expect(204)

    const after = itemOf(await agent.get(`/api/academic-items/${item.id}`))
    expect(after).toMatchObject({ title: 'ER diagram', subjectId: null, subject: null })
  })

  it('stops at 100 subjects', async () => {
    const { agent, user } = await signUp(app)
    await prisma.subject.createMany({
      data: Array.from({ length: 100 }, (_, i) => ({ userId: user.id, name: `Subject ${i}` })),
    })
    const res = await agent.post('/api/subjects').send({ name: 'One more' })
    expect(res.status).toBe(409)
    expect(errorOf(res).code).toBe('LIMIT_REACHED')
  })

  it("can't see, change or delete someone else's subjects", async () => {
    const owner = (await signUp(app)).agent
    const other = (await signUp(app)).agent
    const { id } = await createSubject(owner, 'DBMS')

    expect(await names(other)).toEqual([])
    expect((await other.patch(`/api/subjects/${id}`).send({ name: 'Mine' })).status).toBe(404)
    expect((await other.delete(`/api/subjects/${id}`)).status).toBe(404)
    expect(await names(owner)).toEqual(['DBMS'])
  })
})
