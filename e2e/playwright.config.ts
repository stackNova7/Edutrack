import { defineConfig, devices } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { MAIL_PORT } from './tests/mailbox.js'

// Drives the built app in a real browser. It has its own ports and its own database, so it can
// run beside the development servers and never touches their data.
const API_PORT = 4100
const WEB_PORT = 5183
const WEB = `http://localhost:${WEB_PORT}`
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
    baseURL: WEB,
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
  webServer: [
    {
      // Migrating also creates the database the first time.
      command: 'npx prisma migrate deploy && npm run build && npm start',
      cwd: '../server',
      url: `http://localhost:${API_PORT}/api/health`,
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      env: {
        NODE_ENV: 'production',
        PORT: String(API_PORT),
        LOG_LEVEL: 'warn',
        DATABASE_URL: DATABASE,
        JWT_SECRET: randomBytes(48).toString('base64url'),
        CLIENT_ORIGIN: WEB,
        // No test may reach a real AI service or mail server, whatever the local .env says.
        AI_API_KEY: '',
        SMTP_URL: `smtp://localhost:${MAIL_PORT}`,
        EMAIL_FROM: 'EduTrack <edutrack@example.com>',
      },
    },
    {
      command: `npm run build && npm run preview -- --port ${WEB_PORT} --strictPort`,
      cwd: '../client',
      url: WEB,
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      env: { API_URL: `http://localhost:${API_PORT}` },
    },
  ],
})
