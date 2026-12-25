import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import { errorOf, PASSWORD, resetDatabase, signIn, signUp, userOf } from './helpers.js'

const app = createApp({ rateLimits: false })

interface OnboardingJson {
  user: { onboarded: boolean; timeZone: string; preferences: { studyDays: string[] } }
  categories: { id: string; name: string; color: string; position: number }[]
  subjects: { id: string; name: string; semester: string | null; courseLabel: string | null }[]
}

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

describe('PATCH /api/me', () => {
  it('updates the name, time zone and only the preferences sent', async () => {
    const { agent } = await signUp(app)

    const res = await agent.patch('/api/me').send({
      name: 'Asha R.',
      timeZone: 'Europe/London',
      preferences: { weekStartsOn: 'sun', notifications: { taskReminders: false } },
    })

    expect(res.status).toBe(200)
    expect(userOf(res)).toMatchObject({
      name: 'Asha R.',
      timeZone: 'Europe/London',
      preferences: {
        studyDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
        weekStartsOn: 'sun',
        notifications: { taskReminders: false, reminderMinutesBefore: 60, dailySummary: true },
      },
    })
    expect(userOf(await agent.get('/api/me')).preferences.weekStartsOn).toBe('sun')
  })

  it('says so when there is nothing to update', async () => {
    const { agent } = await signUp(app)

    const res = await agent.patch('/api/me').send({})

    expect(res.status).toBe(400)
    expect(errorOf(res).message).toBe(
      'Nothing to update: send a name, email, time zone or preferences.',
    )
  })

  it('rejects a repeated study day and an unknown time zone', async () => {
    const { agent } = await signUp(app)

    const res = await agent
      .patch('/api/me')
      .send({ timeZone: 'Nowhere/Town', preferences: { studyDays: ['mon', 'mon'] } })

    expect(res.status).toBe(400)
    expect(Object.keys(errorOf(res).details ?? {}).sort()).toEqual(['preferences', 'timeZone'])
  })

  it('changes the email only with the current password', async () => {
    const { agent, account } = await signUp(app)

    const missing = await agent.patch('/api/me').send({ email: 'new@example.com' })
    expect(missing.status).toBe(400)
    expect(errorOf(missing).details).toEqual({
      currentPassword: ['Enter your current password to change your email.'],
    })

    const wrong = await agent
      .patch('/api/me')
      .send({ email: 'new@example.com', currentPassword: 'not it' })
    expect(errorOf(wrong).details).toEqual({ currentPassword: ['That password is not correct.'] })

    const ok = await agent
      .patch('/api/me')
      .send({ email: 'New@Example.com', currentPassword: PASSWORD })
    expect(ok.status).toBe(200)
    expect(userOf(ok).email).toBe('new@example.com')
    expect((await signIn(app, 'new@example.com')).res.status).toBe(200)
    expect((await signIn(app, account.email)).res.status).toBe(401)
  })

  it("won't take another account's email", async () => {
    const other = await signUp(app)
    const { agent } = await signUp(app)

    const res = await agent
      .patch('/api/me')
      .send({ email: other.account.email, currentPassword: PASSWORD })

    expect(res.status).toBe(409)
    expect(errorOf(res).code).toBe('EMAIL_TAKEN')
    expect(errorOf(res).details).toEqual({ email: ['Another account already uses this email.'] })
  })
})

describe('POST /api/me/password', () => {
  it('changes the password and signs out every other device', async () => {
    const { agent, account } = await signUp(app)
    const phone = await signIn(app, account.email)

    const res = await agent
      .post('/api/me/password')
      .send({ currentPassword: PASSWORD, newPassword: 'a brand new passphrase' })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ otherSessionsEnded: 1 })
    expect((await agent.get('/api/me')).status).toBe(200)
    expect((await phone.agent.get('/api/me')).status).toBe(401)
    expect((await signIn(app, account.email, PASSWORD)).res.status).toBe(401)
    expect((await signIn(app, account.email, 'a brand new passphrase')).res.status).toBe(200)
  })

  it('needs the right current password and a different new one', async () => {
    const { agent } = await signUp(app)

    const wrong = await agent
      .post('/api/me/password')
      .send({ currentPassword: 'not it', newPassword: 'a brand new passphrase' })
    expect(wrong.status).toBe(400)
    expect(errorOf(wrong).details).toEqual({ currentPassword: ['That password is not correct.'] })

    const same = await agent
      .post('/api/me/password')
      .send({ currentPassword: PASSWORD, newPassword: PASSWORD })
    expect(same.status).toBe(400)
    expect(errorOf(same).details).toEqual({
      newPassword: ['Choose a password different from your current one.'],
    })
  })
})

describe('POST /api/me/onboarding', () => {
  it('saves the setup and creates the default categories and the subjects', async () => {
    const { agent } = await signUp(app)

    const res = await agent.post('/api/me/onboarding').send({
      timeZone: 'Asia/Kolkata',
      preferences: { studyDays: ['mon', 'wed', 'fri', 'sat'] },
      subjects: [
        { name: 'Operating Systems', semester: 'Semester 4', courseLabel: 'B.Tech CSE' },
        { name: 'Discrete Maths', semester: '  ' },
      ],
    })

    expect(res.status).toBe(200)
    const body = res.body as OnboardingJson
    expect(body.user).toMatchObject({
      onboarded: true,
      timeZone: 'Asia/Kolkata',
      preferences: { studyDays: ['mon', 'wed', 'fri', 'sat'] },
    })
    expect(body.categories.map(({ name, color, position }) => ({ name, color, position }))).toEqual(
      [
        { name: 'College', color: '#2563eb', position: 0 },
        { name: 'Personal', color: '#9333ea', position: 1 },
        { name: 'Coding', color: '#059669', position: 2 },
        { name: 'Exams', color: '#dc2626', position: 3 },
        { name: 'Health/Routine', color: '#d97706', position: 4 },
      ],
    )
    expect(
      body.subjects.map(({ name, semester, courseLabel }) => [name, semester, courseLabel]),
    ).toEqual([
      ['Discrete Maths', null, null],
      ['Operating Systems', 'Semester 4', 'B.Tech CSE'],
    ])
  })

  it('uses the categories the person picked instead of the defaults', async () => {
    const { agent } = await signUp(app)

    const res = await agent.post('/api/me/onboarding').send({
      timeZone: 'UTC',
      categories: [
        { name: 'Lab work', color: '#0EA5E9' },
        { name: 'Placements', color: '#22c55e' },
      ],
    })

    expect(res.status).toBe(200)
    expect((res.body as OnboardingJson).categories.map((c) => [c.name, c.color])).toEqual([
      ['Lab work', '#0ea5e9'],
      ['Placements', '#22c55e'],
    ])
  })

  it('runs only once', async () => {
    const { agent } = await signUp(app)
    await agent.post('/api/me/onboarding').send({ timeZone: 'UTC' }).expect(200)

    const again = await agent.post('/api/me/onboarding').send({ timeZone: 'UTC' })

    expect(again.status).toBe(409)
    expect(errorOf(again).code).toBe('ALREADY_ONBOARDED')
    expect(await prisma.category.count()).toBe(5)
  })

  it('rejects two categories with the same name', async () => {
    const { agent } = await signUp(app)

    const res = await agent.post('/api/me/onboarding').send({
      timeZone: 'UTC',
      categories: [
        { name: 'Exams', color: '#dc2626' },
        { name: 'exams', color: '#2563eb' },
      ],
    })

    expect(res.status).toBe(400)
    expect(errorOf(res).details).toEqual({ categories: ['Each category needs a different name.'] })
    expect(userOf(await agent.get('/api/me')).onboarded).toBe(false)
  })

  it("keeps each person's categories to themselves", async () => {
    const first = await signUp(app)
    const second = await signUp(app)
    await first.agent.post('/api/me/onboarding').send({ timeZone: 'UTC' }).expect(200)

    const res = await second.agent.post('/api/me/onboarding').send({
      timeZone: 'UTC',
      categories: [{ name: 'Only mine', color: '#111111' }],
    })

    expect((res.body as OnboardingJson).categories.map((c) => c.name)).toEqual(['Only mine'])
  })

  it('needs a signed-in user', async () => {
    const res = await request(app).post('/api/me/onboarding').send({ timeZone: 'UTC' })
    expect(res.status).toBe(401)
  })
})
