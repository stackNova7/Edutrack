import request from 'supertest'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import {
  ACCESS,
  PASSWORD,
  REFRESH,
  cookieValue,
  errorOf,
  newAccount,
  resetDatabase,
  setCookieLine,
  signIn,
  signUp,
  userOf,
} from './helpers.js'

const app = createApp({ rateLimits: false })

beforeEach(resetDatabase)
afterEach(() => {
  vi.useRealTimers()
})
afterAll(async () => {
  await prisma.$disconnect()
})

describe('POST /api/auth/signup', () => {
  it('creates the account, signs it in and returns the profile', async () => {
    const { res, user } = await signUp(app, {
      name: '  Asha Rao ',
      email: ' Asha.Rao@Example.COM',
      timeZone: 'Asia/Kolkata',
    })

    expect(res.status).toBe(201)
    expect(user).toEqual({
      id: expect.any(String) as string,
      name: 'Asha Rao',
      email: 'asha.rao@example.com',
      timeZone: 'Asia/Kolkata',
      preferences: {
        studyDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
        weekStartsOn: 'mon',
        notifications: {
          taskReminders: true,
          reminderMinutesBefore: 60,
          dailySummary: true,
          summaryTime: '08:00',
          lateReminders: true,
          blockReminders: true,
          blockMinutesBefore: 10,
        },
        assistant: false,
      },
      onboarded: false,
      onboardedAt: null,
      createdAt: expect.any(String) as string,
    })
    expect(res.text).not.toContain('passwordHash')
  })

  it('sets HTTP-only, SameSite=Strict cookies scoped to the API', async () => {
    const { res } = await signUp(app)

    const access = setCookieLine(res, ACCESS)
    const refresh = setCookieLine(res, REFRESH)
    expect(access).toMatch(/; Path=\/api;/)
    expect(refresh).toMatch(/; Path=\/api\/auth;/)
    for (const line of [access, refresh]) {
      expect(line).toContain('HttpOnly')
      expect(line).toContain('SameSite=Strict')
    }
  })

  it('stores an Argon2id hash, never the password', async () => {
    const { user } = await signUp(app)

    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
    expect(row.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/)
    expect(row.passwordHash).not.toContain(PASSWORD)
  })

  it('refuses a second account for the same email, whatever its case', async () => {
    const { account } = await signUp(app)

    const res = await request(app)
      .post('/api/auth/signup')
      .send(newAccount({ email: account.email.toUpperCase() }))

    expect(res.status).toBe(409)
    expect(errorOf(res)).toMatchObject({
      code: 'EMAIL_TAKEN',
      details: { email: [expect.stringContaining('already exists') as string] },
    })
  })

  it('explains every field that needs fixing', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ name: '   ', email: 'not-an-email', password: 'short', timeZone: 'Mars/Base' })

    expect(res.status).toBe(400)
    expect(errorOf(res)).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Some fields need fixing before this can be saved.',
      details: {
        name: ['Enter your name.'],
        email: ['Enter a valid email address, such as name@example.com.'],
        password: ['Use at least 8 characters.'],
        timeZone: ['Choose a valid time zone, such as Asia/Kolkata.'],
      },
    })
    expect(await prisma.user.count()).toBe(0)
  })
})

describe('POST /api/auth/signin', () => {
  it('signs in with the right password, ignoring email case', async () => {
    const { account } = await signUp(app)

    const { agent, res } = await signIn(app, account.email.toUpperCase())

    expect(res.status).toBe(200)
    expect(userOf(res).email).toBe(account.email)
    expect(cookieValue(res, ACCESS)).toBeTruthy()
    expect(cookieValue(res, REFRESH)).toBeTruthy()
    const me = await agent.get('/api/me')
    expect(me.status).toBe(200)
    expect(userOf(me).email).toBe(account.email)
  })

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const { account } = await signUp(app)

    const wrongPassword = await signIn(app, account.email, 'not the password')
    const unknownEmail = await signIn(app, 'nobody@example.com')

    for (const { res } of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401)
      expect(res.body).toEqual({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'That email and password do not match an account.',
        },
      })
      expect(setCookieLine(res, ACCESS)).toBeUndefined()
    }
  })

  it('gives each device its own session', async () => {
    const { account } = await signUp(app)
    const laptop = await signIn(app, account.email)
    const phone = await signIn(app, account.email)

    await laptop.agent.post('/api/auth/signout').expect(204)

    expect((await laptop.agent.get('/api/me')).status).toBe(401)
    expect((await phone.agent.get('/api/me')).status).toBe(200)
  })
})

describe('protected routes', () => {
  it('ask for a sign-in when there is no access cookie', async () => {
    const res = await request(app).get('/api/me')

    expect(res.status).toBe(401)
    expect(errorOf(res)).toEqual({
      code: 'UNAUTHENTICATED',
      message: 'Please sign in to continue.',
    })
  })

  it('reject an access token that was altered', async () => {
    const { res } = await signUp(app)
    const token = cookieValue(res, ACCESS) ?? ''
    const [header, payload, signature] = token.split('.')
    const forged = `${header}.${payload}.${signature?.startsWith('A') ? 'B' : 'A'}${signature?.slice(1)}`

    const me = await request(app).get('/api/me').set('Cookie', `${ACCESS}=${forged}`)

    expect(me.status).toBe(401)
  })

  it('reject an access token once its 15 minutes are up, until it is refreshed', async () => {
    const { agent, res } = await signUp(app)
    const token = cookieValue(res, ACCESS) ?? ''

    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + 16 * 60 * 1000)

    const expired = await request(app).get('/api/me').set('Cookie', `${ACCESS}=${token}`)
    expect(expired.status).toBe(401)

    await agent.post('/api/auth/refresh').expect(200)
    expect((await agent.get('/api/me')).status).toBe(200)
  })
})

describe('POST /api/auth/refresh', () => {
  it('replaces the refresh token every time', async () => {
    const { agent, res: signUpRes } = await signUp(app)

    const res = await agent.post('/api/auth/refresh')

    expect(res.status).toBe(200)
    expect(userOf(res).id).toBeTruthy()
    expect(cookieValue(res, ACCESS)).toBeTruthy()
    const next = cookieValue(res, REFRESH)
    expect(next).toBeTruthy()
    expect(next).not.toBe(cookieValue(signUpRes, REFRESH))
  })

  it('lets a tab that refreshed a moment late keep going', async () => {
    const { agent, res } = await signUp(app)
    const original = cookieValue(res, REFRESH) ?? ''
    await agent.post('/api/auth/refresh').expect(200)

    const late = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${REFRESH}=${original}`)

    expect(late.status).toBe(200)
    expect(cookieValue(late, ACCESS)).toBeTruthy()
    // The other tab already holds the new refresh token; this answer doesn't overwrite it.
    expect(setCookieLine(late, REFRESH)).toBeUndefined()
  })

  it('ends the session when an old refresh token is replayed later', async () => {
    const { agent, res, user } = await signUp(app)
    const stolen = cookieValue(res, REFRESH) ?? ''
    await agent.post('/api/auth/refresh').expect(200)

    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + 60_000)
    const replay = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${REFRESH}=${stolen}`)

    expect(replay.status).toBe(401)
    expect(cookieValue(replay, REFRESH)).toBe('')
    // The rightful owner is signed out too: nobody can tell which copy was the stolen one.
    expect((await agent.get('/api/me')).status).toBe(401)
    expect((await agent.post('/api/auth/refresh')).status).toBe(401)
    const sessions = await prisma.session.findMany({ where: { userId: user.id } })
    expect(sessions.every((session) => session.revokedAt !== null)).toBe(true)
  })

  it('asks for a sign-in without a refresh cookie, and clears any stale cookies', async () => {
    const res = await request(app).post('/api/auth/refresh').set('Cookie', `${REFRESH}=made-up`)

    expect(res.status).toBe(401)
    expect(errorOf(res).code).toBe('UNAUTHENTICATED')
    expect(cookieValue(res, ACCESS)).toBe('')
    expect(cookieValue(res, REFRESH)).toBe('')
  })

  it('stores only a hash of the refresh token', async () => {
    const { res, user } = await signUp(app)
    const token = cookieValue(res, REFRESH) ?? ''

    const session = await prisma.session.findFirstOrThrow({ where: { userId: user.id } })
    expect(session.refreshTokenHash).not.toBe(token)
    expect(session.refreshTokenHash).toHaveLength(43)
  })
})

describe('POST /api/auth/signout', () => {
  it('ends the session at once and clears both cookies', async () => {
    const { agent, res } = await signUp(app)
    const access = cookieValue(res, ACCESS) ?? ''
    const refresh = cookieValue(res, REFRESH) ?? ''

    const out = await agent.post('/api/auth/signout')

    expect(out.status).toBe(204)
    expect(cookieValue(out, ACCESS)).toBe('')
    expect(cookieValue(out, REFRESH)).toBe('')
    // Copies of the old cookies stop working too, even though the access token hasn't expired.
    const me = await request(app).get('/api/me').set('Cookie', `${ACCESS}=${access}`)
    expect(me.status).toBe(401)
    const again = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${REFRESH}=${refresh}`)
    expect(again.status).toBe(401)
  })

  it('succeeds without any cookies', async () => {
    expect((await request(app).post('/api/auth/signout')).status).toBe(204)
  })
})
