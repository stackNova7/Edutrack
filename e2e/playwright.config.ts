import { defineConfig, devices } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { MAIL_PORT } from './tests/mailbox.js'

// Drives the built app in a real browser. It has its own port and its own database, so it can run
// beside the development servers and never touches their data.
const PORT = 4100
const SITE = `http://localhost:${PORT}`
const DATABASE =
  process.env.E2E_DATABASE_URL ?? 'postgresql://edutrack:edutrack@localhost:5432/edutrack_e2e'

export default defineConfig({
  testDir: 'tests',
  // Ample here; GitHub's machines are slower.
  timeout: 120_000,
  outputDir: 'results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: SITE,
    locale: 'en-GB',
    timezoneId: 'Asia/Kolkata',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // The Chrome that is already installed, here and on GitHub's machines.
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    {
      name: 'phone',
      testMatch: 'accessibility.spec.ts',
      use: { ...devices['Pixel 7'], channel: 'chrome' },
    },
  ],
  webServer: {
    // The API serves the site too, as it does when it's hosted. Migrating also creates the
    // database the first time.
    command: 'npm run build && cd server && npx prisma migrate deploy && npm start',
    cwd: '..',
    url: `${SITE}/api/health`,
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
    env: {
      NODE_ENV: 'production',
      PORT: String(PORT),
      LOG_LEVEL: 'warn',
      DATABASE_URL: DATABASE,
      JWT_SECRET: randomBytes(48).toString('base64url'),
      CLIENT_ORIGIN: SITE,
      CLIENT_DIST: '../client/dist',
      // No test may reach a real AI service or mail server, whatever the local .env says.
      AI_API_KEY: '',
      SMTP_URL: `smtp://localhost:${MAIL_PORT}`,
      EMAIL_FROM: 'EduTrack <edutrack@example.com>',
    },
  },
})
