import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import {
  type Agent,
  type CategoryJson,
  createCategory,
  createTask,
  errorOf,
  listTasks,
  resetDatabase,
  signUp,
} from './helpers.js'

const app = createApp({ rateLimits: false })

const list = async (agent: Agent) =>
  ((await agent.get('/api/categories')).body as { categories: CategoryJson[] }).categories
const names = async (agent: Agent) => (await list(agent)).map((category) => category.name)

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

describe('/api/categories', () => {
  it('needs a signed-in user', async () => {
    expect((await request(app).get('/api/categories')).status).toBe(401)
  })

  it('lists categories in order with the number of open tasks in each', async () => {
    const { agent } = await signUp(app)
    const labs = await createCategory(agent, 'Labs', '#0EA5E9')
    await createCategory(agent, 'Reading')
    await createTask(agent, { title: 'Write up', categoryId: labs.id })
    await createTask(agent, { title: 'Done already', categoryId: labs.id, status: 'completed' })
    const old = await createTask(agent, { title: 'Old', categoryId: labs.id })
    await agent.patch(`/api/tasks/${old.id}`).send({ archived: true }).expect(200)

    expect(await list(agent)).toMatchObject([
      { name: 'Labs', color: '#0ea5e9', position: 0, openTaskCount: 1 },
      { name: 'Reading', position: 1, openTaskCount: 0 },
    ])
  })

  it('refuses a second category with the same name, whatever its case', async () => {
    const { agent } = await signUp(app)
    const labs = await createCategory(agent, 'Labs')
    const reading = await createCategory(agent, 'Reading')

    const create = await agent.post('/api/categories').send({ name: ' labs ', color: '#111111' })
    expect(create.status).toBe(409)
    expect(errorOf(create).code).toBe('CATEGORY_EXISTS')
    const rename = await agent.patch(`/api/categories/${reading.id}`).send({ name: 'LABS' })
    expect(rename.status).toBe(409)

    // Changing only the case of its own name is fine.
    await agent.patch(`/api/categories/${labs.id}`).send({ name: 'LABS' }).expect(200)
    expect(await names(agent)).toEqual(['LABS', 'Reading'])
  })

  it('reorders, but only when every category is listed', async () => {
    const { agent } = await signUp(app)
    const a = await createCategory(agent, 'A')
    const b = await createCategory(agent, 'B')
    const c = await createCategory(agent, 'C')
    const order = (ids: string[]) => agent.put('/api/categories/order').send({ ids })

    expect((await order([c.id, a.id, b.id])).status).toBe(200)
    expect(await names(agent)).toEqual(['C', 'A', 'B'])

    expect((await order([a.id, b.id])).status).toBe(400)
    expect((await order([a.id, a.id, b.id])).status).toBe(400)
    expect(await names(agent)).toEqual(['C', 'A', 'B'])
  })

  it('keeps the tasks of a deleted category, without a category', async () => {
    const { agent } = await signUp(app)
    const labs = await createCategory(agent, 'Labs')
    await createTask(agent, { title: 'Write up', categoryId: labs.id })

    await agent.delete(`/api/categories/${labs.id}`).expect(204)

    const { tasks } = await listTasks(agent)
    expect(tasks).toMatchObject([{ title: 'Write up', categoryId: null, category: null }])
  })

  it('stops at 50 categories', async () => {
    const { agent, user } = await signUp(app)
    await prisma.category.createMany({
      data: Array.from({ length: 50 }, (_, position) => ({
        userId: user.id,
        name: `Category ${position}`,
        color: '#111111',
        position,
      })),
    })

    const res = await agent.post('/api/categories').send({ name: 'One more', color: '#111111' })
    expect(res.status).toBe(409)
    expect(errorOf(res).code).toBe('LIMIT_REACHED')
  })

  it("can't see, change, reorder or delete someone else's categories", async () => {
    const owner = await signUp(app)
    const other = await signUp(app)
    const labs = await createCategory(owner.agent, 'Labs')
    const mine = await createCategory(other.agent, 'Mine')
    const url = `/api/categories/${labs.id}`

    expect(await names(other.agent)).toEqual(['Mine'])
    expect((await other.agent.patch(url).send({ name: 'Taken' })).status).toBe(404)
    expect((await other.agent.delete(url)).status).toBe(404)
    const order = await other.agent.put('/api/categories/order').send({ ids: [labs.id, mine.id] })
    expect(order.status).toBe(400)
    expect(await names(owner.agent)).toEqual(['Labs'])
  })
})
