import { afterAll, beforeEach, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import { requireAuth } from '../src/modules/auth/require-auth.js'
import { fillAccount } from './full-account.js'
import { errorOf, resetDatabase, signUp } from './helpers.js'

const app = createApp({ rateLimits: false, mailer: { send: () => Promise.resolve() } })

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

interface Layer {
  handle: unknown
  route?: { path: string; methods: Record<string, boolean> }
}
const layersOf = (handle: unknown) => (handle as { stack?: Layer[] }).stack ?? []

/** The routers mounted on the app, one per feature. */
const features = (app.router as unknown as { stack: Layer[] }).stack
  .map((layer) => layersOf(layer.handle))
  .filter((layers) => layers.length > 0)

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete'

/** Every address that names a record, with a request that its owner could make. */
async function requestsFor(userId: string) {
  const own = { where: { userId }, select: { id: true } }
  const task = await prisma.task.findFirstOrThrow(own)
  const subtask = await prisma.subtask.findFirstOrThrow({ where: { taskId: task.id } })
  const goal = await prisma.goal.findFirstOrThrow(own)
  const milestone = await prisma.milestone.findFirstOrThrow({ where: { goalId: goal.id } })
  const item = await prisma.academicItem.findFirstOrThrow(own)
  const subject = await prisma.subject.findFirstOrThrow(own)
  const category = await prisma.category.findFirstOrThrow({
    where: { userId, tasks: { some: {} } },
  })
  const semester = await prisma.semester.findFirstOrThrow(own)
  const habit = await prisma.habit.findFirstOrThrow(own)
  const block = await prisma.scheduleBlock.findFirstOrThrow(own)
  const entry = await prisma.timeEntry.findFirstOrThrow(own)

  const title = { title: 'Changed' }
  const name = { name: 'Changed' }
  const time = { date: '2027-03-08', start: '10:00', end: '11:00' }
  const requests: [Method, string, string, object?][] = [
    ['get', `/tasks/${task.id}`, '/:id'],
    ['patch', `/tasks/${task.id}`, '/:id', title],
    ['delete', `/tasks/${task.id}`, '/:id'],
    ['post', `/tasks/${task.id}/subtasks`, '/', title],
    ['put', `/tasks/${task.id}/subtasks/order`, '/order', { ids: [subtask.id] }],
    ['patch', `/tasks/${task.id}/subtasks/${subtask.id}`, '/:subtaskId', { isCompleted: true }],
    ['delete', `/tasks/${task.id}/subtasks/${subtask.id}`, '/:subtaskId'],
    ['patch', `/goals/${goal.id}`, '/:id', title],
    ['delete', `/goals/${goal.id}`, '/:id'],
    ['post', `/goals/${goal.id}/milestones`, '/', title],
    ['put', `/goals/${goal.id}/milestones/order`, '/order', { ids: [milestone.id] }],
    ['patch', `/goals/${goal.id}/milestones/${milestone.id}`, '/:milestoneId', title],
    ['delete', `/goals/${goal.id}/milestones/${milestone.id}`, '/:milestoneId'],
    ['get', `/academic-items/${item.id}`, '/:id'],
    ['patch', `/academic-items/${item.id}`, '/:id', title],
    ['delete', `/academic-items/${item.id}`, '/:id'],
    ['patch', `/subjects/${subject.id}`, '/:id', name],
    ['delete', `/subjects/${subject.id}`, '/:id'],
    ['patch', `/categories/${category.id}`, '/:id', name],
    ['delete', `/categories/${category.id}`, '/:id'],
    ['patch', `/semesters/${semester.id}`, '/:id', name],
    ['delete', `/semesters/${semester.id}`, '/:id'],
    ['patch', `/habits/${habit.id}`, '/:id', name],
    ['put', `/habits/${habit.id}/days/2027-03-02`, '/:id/days/:date', { completed: false }],
    ['delete', `/habits/${habit.id}`, '/:id'],
    ['patch', `/schedule/${block.id}`, '/:id', { on: '2027-03-08', scope: 'day', ...title }],
    ['put', `/schedule/${block.id}/days/2027-03-08`, '/:id/days/:date', { completed: false }],
    ['delete', `/schedule/${block.id}?on=2027-03-08&scope=day`, '/:id'],
    ['patch', `/time-entries/${entry.id}`, '/:id', time],
    ['delete', `/time-entries/${entry.id}`, '/:id'],
  ]
  return requests
}

it('asks for a sign-in before anything but the health check and signing in', () => {
  const open = features.filter((layers) => layers[0]?.handle !== requireAuth)
  const paths = open.flat().map((layer) => layer.route?.path)
  expect(paths).toEqual([
    '/',
    '/signup',
    '/signin',
    '/refresh',
    '/password-reset',
    '/forgot-password',
    '/reset-password',
    '/signout',
  ])
})

it('never opens, changes or deletes a record for anyone but its owner', async () => {
  const owner = await signUp(app)
  await fillAccount(owner.user.id)
  const stranger = await signUp(app)
  const kept = async () => {
    const res = await owner.agent.get('/api/me/export')
    return { ...(res.body as Record<string, unknown>), file: null }
  }
  const before = await kept()

  const requests = await requestsFor(owner.user.id)
  for (const [method, path, , body] of requests) {
    const res = await stranger.agent[method](`/api${path}`).send(body)
    expect([method, path, res.status, errorOf(res).code]).toEqual([method, path, 404, 'NOT_FOUND'])
  }
  expect(await kept()).toEqual(before)

  // A new address has to join the list above. Weeks aren't records: everyone has the same ones.
  const inside = features.flatMap((layers) => layers.flatMap((layer) => layersOf(layer.handle)))
  const routes = [
    ...features.flat().filter((layer) => /:(?!weekOf)/.test(layer.route?.path ?? '')),
    ...inside,
  ].flatMap(({ route }) =>
    Object.keys(route?.methods ?? {}).map((method) => `${method} ${route?.path}`),
  )
  expect(requests.map(([method, , route]) => `${method} ${route}`).sort()).toEqual(routes.sort())
})
