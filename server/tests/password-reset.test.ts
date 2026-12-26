import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import type { Email } from '../src/lib/mailer.js'
import { prisma } from '../src/lib/prisma.js'
import { errorOf, PASSWORD, resetDatabase, signIn, signUp } from './helpers.js'

const NEW_PASSWORD = 'a brand new passphrase'

let sent: Email[] = []
const mailer = {
  send: (email: Email) => {
    sent.push(email)
    return Promise.resolve()
  },
}
const app = createApp({ rateLimits: false, mailer })

beforeEach(async () => {
  await resetDatabase()
  sent = []
})
afterAll(async () => {
  await prisma.$disconnect()
})

const ask = (email: string, on = app) =>
  request(on).post('/api/auth/forgot-password').send({ email })
const reset = (token: string, password = NEW_PASSWORD, on = app) =>
  request(on).post('/api/auth/reset-password').send({ token, password })

/** Asks for a link and returns the secret in it. */
async function linkFor(email: string, on = app) {
  const before = sent.length
  expect((await ask(email, on)).status).toBe(204)
  // The email leaves after the answer.
  await vi.waitFor(() => expect(sent).toHaveLength(before + 1))
  const token = /\/reset-password#(\S+)/.exec(sent.at(-1)?.text ?? '')?.[1]
  if (!token) throw new Error('No link in the email')
  return token
}

describe('forgotten passwords', () => {
  it('replaces the password through an emailed link and signs out every device', async () => {
    const { account, agent } = await signUp(app)

    const token = await linkFor(account.email.toUpperCase())
    expect(sent[0]).toMatchObject({ to: account.email, subject: 'Choose a new EduTrack password' })
    expect((await reset(token)).status).toBe(204)

    expect((await agent.get('/api/me')).status).toBe(401)
    expect((await agent.post('/api/auth/refresh')).status).toBe(401)
    expect((await signIn(app, account.email, PASSWORD)).res.status).toBe(401)
    expect((await signIn(app, account.email, NEW_PASSWORD)).res.status).toBe(200)
  })

  it('takes each link once, and older ones not at all', async () => {
    const { account } = await signUp(app)
    const older = await linkFor(account.email)
    const newer = await linkFor(account.email)

    const both = await Promise.all([reset(newer), reset(newer, 'some other passphrase')])
    expect(both.map((res) => res.status).sort()).toEqual([204, 410])
    expect(errorOf(await reset(older)).code).toBe('RESET_LINK_ENDED')
  })

  it('takes a link for an hour, and keeps it when the new password is too short', async () => {
    const { account } = await signUp(app)
    const token = await linkFor(account.email)

    expect(errorOf(await reset(token, 'short')).details).toHaveProperty('password')
    await prisma.passwordReset.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } })
    expect((await reset(token)).status).toBe(410)
    expect((await reset('made-up')).status).toBe(410)
    expect((await signIn(app, account.email)).res.status).toBe(200)
  })

  it('gives the same answer for an address without an account, and emails nobody', async () => {
    const { account } = await signUp(app)
    const unknown = await ask('nobody@example.com')
    // By the time a later email is out, one for the unknown address would be too.
    await linkFor(account.email)

    expect([unknown.status, unknown.text]).toEqual([204, ''])
    expect(sent.map((email) => email.to)).toEqual([account.email])
  })

  it('stores no usable link, and drops links when the password or email changes', async () => {
    const { account, agent } = await signUp(app)
    const first = await linkFor(account.email)
    const rows = await prisma.passwordReset.findMany()
    expect(JSON.stringify(rows)).not.toContain(first)

    await agent
      .post('/api/me/password')
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
      .expect(200)
    expect((await reset(first)).status).toBe(410)

    const second = await linkFor(account.email)
    await agent
      .patch('/api/me')
      .send({ email: 'moved@example.com', currentPassword: NEW_PASSWORD })
      .expect(200)
    expect((await reset(second)).status).toBe(410)
  })

  it('sends one address three links an hour, and then lets a locked-out person in', async () => {
    const limited = createApp({ mailer })
    const { account } = await signUp(limited)
    for (let i = 0; i < 10; i += 1) await signIn(limited, account.email, 'wrong guess')
    expect((await signIn(limited, account.email)).res.status).toBe(429)

    const token = await linkFor(account.email, limited)
    await linkFor(account.email, limited)
    const last = await linkFor(account.email, limited)
    expect((await ask(account.email, limited)).status).toBe(429)

    expect((await reset(last, NEW_PASSWORD, limited)).status).toBe(204)
    expect((await reset(token, NEW_PASSWORD, limited)).status).toBe(410)
    expect((await signIn(limited, account.email, NEW_PASSWORD)).res.status).toBe(200)
  })

  it('is off without a mail server', async () => {
    const offline = createApp({ rateLimits: false, mailer: null })
    const available = (on: typeof app) => request(on).get('/api/auth/password-reset')
    expect((await available(app)).body).toEqual({ available: true })
    expect((await available(offline)).body).toEqual({ available: false })
    expect((await ask('asha@example.com', offline)).status).toBe(404)
  })
})
