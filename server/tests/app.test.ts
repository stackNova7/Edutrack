import request from 'supertest'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'

const app = createApp()

afterAll(async () => {
  await prisma.$disconnect()
})

describe('GET /api/health', () => {
  it('reports the API and the database as up', async () => {
    const res = await request(app).get('/api/health')

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'ok', database: 'up' })
  })

  it('sends security headers', async () => {
    const res = await request(app).get('/api/health')

    expect(res.headers).toMatchObject({ 'x-content-type-options': 'nosniff' })
    expect(res.headers).not.toHaveProperty('x-powered-by')
  })
})

describe('error responses', () => {
  it('answers unknown routes with a JSON 404', async () => {
    const res = await request(app).get('/api/does-not-exist')

    expect(res.status).toBe(404)
    expect(res.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'No route for GET /api/does-not-exist' },
    })
  })

  it('rejects a malformed JSON body with a 400', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"title":')

    expect(res.status).toBe(400)
    expect(res.body).toMatchObject({ error: { code: 'INVALID_JSON' } })
  })
})
