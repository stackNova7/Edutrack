import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import { errorOf, newAccount, PASSWORD, resetDatabase, signUp } from './helpers.js'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

describe('origin check', () => {
  const app = createApp({ rateLimits: false })

  it('blocks a sign-in posted from another site', async () => {
    const res = await request(app)
      .post('/api/auth/signin')
      .set('Origin', 'https://evil.example')
      .send({ email: 'a@example.com', password: PASSWORD })

    expect(res.status).toBe(403)
    expect(errorOf(res).code).toBe('FORBIDDEN_ORIGIN')
  })

  it('blocks a cross-site request that hides its Origin', async () => {
    const res = await request(app).post('/api/auth/signout').set('Sec-Fetch-Site', 'cross-site')
    expect(res.status).toBe(403)
  })

  it('lets the EduTrack client through', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .set('Origin', 'http://localhost:5173')
      .set('Sec-Fetch-Site', 'same-origin')
      .send(newAccount())

    expect(res.status).toBe(201)
  })

  it('leaves reads alone', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.example')
    expect(res.status).toBe(200)
  })
})

describe('rate limits', () => {
  it('pauses sign-ins to one account after 10 wrong passwords, even the right one', async () => {
    const app = createApp()
    const { account } = await signUp(app)
    const attempt = (password: string) =>
      request(app).post('/api/auth/signin').send({ email: account.email, password })

    for (let i = 0; i < 10; i += 1) expect((await attempt('wrong guess')).status).toBe(401)
    const blocked = await attempt(PASSWORD)

    expect(blocked.status).toBe(429)
    expect(errorOf(blocked)).toEqual({
      code: 'RATE_LIMITED',
      message: 'Too many attempts. Please wait 15 minutes and try again.',
    })
    expect(blocked.headers).toHaveProperty('retry-after')
  })

  it("doesn't count successful sign-ins", async () => {
    const app = createApp()
    const { account } = await signUp(app)

    for (let i = 0; i < 12; i += 1) {
      const res = await request(app)
        .post('/api/auth/signin')
        .send({ email: account.email, password: PASSWORD })
      expect(res.status).toBe(200)
    }
  })

  it('pauses one address after 20 failed sign-ins across accounts', async () => {
    const app = createApp()
    const attempt = (i: number) =>
      request(app)
        .post('/api/auth/signin')
        .send({ email: `guess.${i}@example.com`, password: 'wrong guess' })

    for (let i = 0; i < 20; i += 1) expect((await attempt(i)).status).toBe(401)
    expect((await attempt(20)).status).toBe(429)
  })

  it('limits guesses at the current password in settings', async () => {
    const app = createApp()
    const { agent } = await signUp(app)
    const guess = () =>
      agent
        .post('/api/me/password')
        .send({ currentPassword: 'wrong guess', newPassword: 'a brand new passphrase' })

    for (let i = 0; i < 10; i += 1) expect((await guess()).status).toBe(400)
    expect((await guess()).status).toBe(429)
  })

  it('limits how often one person can download everything', async () => {
    const app = createApp()
    const { agent } = await signUp(app)
    const other = await signUp(app)

    for (let i = 0; i < 10; i += 1) {
      expect((await agent.get('/api/me/export')).status).toBe(200)
    }
    expect((await agent.get('/api/me/export')).status).toBe(429)
    expect((await other.agent.get('/api/me/export')).status).toBe(200)
  })
})

describe('response headers', () => {
  it('tells browsers not to cache API answers', async () => {
    const { agent } = await signUp(createApp({ rateLimits: false }))
    const res = await agent.get('/api/me')
    expect(res.headers['cache-control']).toBe('no-store')
  })
})
