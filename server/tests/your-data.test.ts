import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { Prisma } from '../src/generated/prisma/client.js'
import { prisma } from '../src/lib/prisma.js'
import { fillAccount } from './full-account.js'
import {
  ACCESS,
  cookieValue,
  errorOf,
  PASSWORD,
  REFRESH,
  resetDatabase,
  signIn,
  signUp,
} from './helpers.js'

const app = createApp({ rateLimits: false })

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

type Counter = { count: () => Promise<number> }

/** How many rows each table has. */
async function rowCounts(): Promise<Record<string, number>> {
  const tables = Object.keys(Prisma.ModelName)
  const delegates = prisma as unknown as Record<string, Counter>
  const counts = await Promise.all(
    tables.map(async (table) => {
      const rows = await delegates[`${table[0]?.toLowerCase()}${table.slice(1)}`]?.count()
      return [table, rows ?? 0] as const
    }),
  )
  return Object.fromEntries(counts)
}

describe('GET /api/me/export', () => {
  it('gives people everything kept about them', async () => {
    const { agent, account, user } = await signUp(app, { timeZone: 'Asia/Kolkata' })
    await fillAccount(user.id)
    // A new table needs a row in fillAccount, a place in the export and a line below.
    expect(Object.entries(await rowCounts()).filter(([, count]) => count === 0)).toEqual([])

    const res = await agent.get('/api/me/export')

    expect(res.status).toBe(200)
    const task = { id: expect.any(String) as string, title: 'Read chapter 4' }
    expect(res.body).toMatchObject({
      file: { from: 'EduTrack' },
      account: { name: 'Asha Rao', email: account.email, timeZone: 'Asia/Kolkata' },
      devices: [{ signedOutAt: null }],
      categories: [{ name: 'College', color: '#2563eb' }],
      subjects: [{ name: 'Physics', semester: 'Semester 3', courseLabel: null }],
      tasks: [
        {
          ...task,
          description: 'Pages 80 to 104',
          category: 'College',
          due: { date: '2027-03-10', time: null },
          subtasks: [{ title: 'Take notes', isCompleted: false }],
        },
      ],
      coursework: [
        {
          title: 'Optics report',
          subject: 'Physics',
          notes: 'Ask about the lens',
          links: [{ title: null, url: 'https://example.com/brief' }],
        },
      ],
      timeBlocks: [
        {
          title: 'Study',
          start: '09:00',
          end: '10:00',
          startsOn: '2027-03-08',
          repeatsOn: ['mon'],
          category: 'College',
          task,
          days: [{ date: '2027-03-08', state: 'completed' }],
        },
      ],
      habits: [{ name: 'Reading', timesPerWeek: 3, doneOn: ['2027-03-02'] }],
      semesters: [{ name: 'Spring 2027', startsOn: '2027-01-04', endsOn: '2027-05-28' }],
      goals: [
        {
          title: 'Pass physics',
          semester: 'Spring 2027',
          milestones: [{ title: 'Midterm', isCompleted: false }],
        },
      ],
      trackedTime: [{ task, startedAt: '2027-03-08T09:00:00.000Z', endedAt: null }],
      weeklyReviews: [{ weekOf: '2027-03-01', wentWell: 'Slept early' }],
      reminders: [{ kind: 'due', about: 'Optics report' }],
      assistant: { lastUsedOn: '2027-03-09', questionsThatDay: 2 },
    })
  })

  it('leaves out the password, the sign-in tokens and everyone else', async () => {
    const { agent, user } = await signUp(app)
    const other = await signUp(app, { name: 'Someone Else' })
    await fillAccount(other.user.id)
    const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
    const session = await prisma.session.findFirstOrThrow({ where: { userId: user.id } })

    const res = await agent.get('/api/me/export')

    expect(res.body).toMatchObject({ tasks: [], coursework: [], goals: [], assistant: null })
    for (const secret of [passwordHash, session.refreshTokenHash, 'Someone Else', 'internal-key']) {
      expect(res.text).not.toContain(secret)
    }
  })

  it('needs a signed-in person', async () => {
    expect((await request(app).get('/api/me/export')).status).toBe(401)
  })
})

describe('POST /api/me/delete', () => {
  it('deletes everything about the person and nothing about anyone else', async () => {
    const { agent, account, user } = await signUp(app)
    await fillAccount(user.id)
    const onlyThem = await rowCounts()
    const other = await signUp(app)
    await fillAccount(other.user.id)

    const res = await agent.post('/api/me/delete').send({ currentPassword: PASSWORD })

    expect(res.status).toBe(204)
    expect(cookieValue(res, ACCESS)).toBeFalsy()
    expect(cookieValue(res, REFRESH)).toBeFalsy()
    // Both accounts were filled alike, so exactly one of them is left in every table.
    expect(await rowCounts()).toEqual(onlyThem)
    expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull()
    expect((await other.agent.get('/api/me')).status).toBe(200)
    expect((await signIn(app, account.email)).res.status).toBe(401)
  })

  it('signs out their other devices and frees the email address', async () => {
    const { agent, account } = await signUp(app)
    const phone = await signIn(app, account.email)

    await agent.post('/api/me/delete').send({ currentPassword: PASSWORD })

    expect((await phone.agent.get('/api/me')).status).toBe(401)
    expect((await phone.agent.post('/api/auth/refresh')).status).toBe(401)
    const again = await request(app).post('/api/auth/signup').send(account)
    expect(again.status).toBe(201)
  })

  it('needs the current password', async () => {
    const { agent } = await signUp(app)

    const wrong = await agent.post('/api/me/delete').send({ currentPassword: 'not it' })
    const missing = await agent.post('/api/me/delete').send({})

    expect(wrong.status).toBe(400)
    expect(errorOf(wrong).details).toEqual({ currentPassword: ['That password is not correct.'] })
    expect(missing.status).toBe(400)
    expect(errorOf(missing).details).toEqual({ currentPassword: ['Enter your current password.'] })
    expect((await agent.get('/api/me')).status).toBe(200)
  })

  it('limits guesses at the password', async () => {
    const limited = createApp()
    const { agent } = await signUp(limited)
    for (let guess = 0; guess < 10; guess += 1) {
      await agent.post('/api/me/delete').send({ currentPassword: `guess ${guess}` })
    }

    const res = await agent.post('/api/me/delete').send({ currentPassword: PASSWORD })

    expect(res.status).toBe(429)
    expect((await agent.get('/api/me')).status).toBe(200)
  })
})
