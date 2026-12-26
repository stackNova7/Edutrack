import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import request from 'supertest'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'

const folder = mkdtempSync(path.join(tmpdir(), 'edutrack-site-'))
mkdirSync(path.join(folder, 'assets'))
writeFileSync(path.join(folder, 'index.html'), '<title>EduTrack</title>')
writeFileSync(path.join(folder, 'theme.js'), 'dark()')
writeFileSync(path.join(folder, 'assets', 'app-1a2b.js'), 'start()'.repeat(400))

const app = createApp({ clientFolder: folder })

afterAll(async () => {
  rmSync(folder, { recursive: true })
  await prisma.$disconnect()
})

describe('serving the site', () => {
  it('answers every page address with the page, checked for a new version each time', async () => {
    for (const address of ['/', '/tasks?view=today', '/academics/subjects', '/apiary']) {
      const res = await request(app).get(address)
      expect([address, res.status, res.text]).toEqual([address, 200, '<title>EduTrack</title>'])
      expect(res.headers['cache-control']).toBe('no-cache')
    }
    expect((await request(app).get('/theme.js')).headers['cache-control']).toBe('no-cache')
  })

  it('lets browsers keep the files in /assets, and says when one is gone', async () => {
    const file = await request(app).get('/assets/app-1a2b.js')
    expect(file.headers).toMatchObject({
      'cache-control': 'public, max-age=31536000, immutable',
      'content-encoding': 'gzip',
    })

    const gone = await request(app).get('/assets/app-old.js')
    expect(gone.status).toBe(404)
    expect(gone.headers['cache-control']).toBeUndefined()
    expect((await request(app).get('/assets/%zz')).status).toBe(400)
  })

  it('only allows what comes from the site itself', async () => {
    const policy = (await request(app).get('/')).headers['content-security-policy']
    expect(policy).toContain("default-src 'self'")
    expect(policy).toContain("frame-ancestors 'none'")
  })

  it('leaves the API as it was', async () => {
    expect((await request(app).get('/api/health')).body).toMatchObject({ status: 'ok' })
    const missing = await request(app).get('/api/nothing')
    expect([missing.status, missing.type]).toEqual([404, 'application/json'])
    // Without a folder there is no site, as in development.
    expect((await request(createApp()).get('/tasks')).status).toBe(404)
  })
})
