import { config } from 'dotenv'
import { defineConfig } from 'vitest/config'

config({ quiet: true })

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Applies pending migrations to the test database before the first test.
    globalSetup: ['tests/global-setup.ts'],
    // Test files share one database, so they run one after another.
    fileParallelism: false,
    // Tests always use the separate edutrack_test database, never development data.
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? '',
      JWT_SECRET: 'test-only-secret-that-is-at-least-32-characters',
      CLIENT_ORIGIN: 'http://localhost:5173',
      TRUST_PROXY: '0',
      CLIENT_DIST: '',
      // No test may reach a real AI service, whatever the local .env says.
      AI_API_KEY: '',
      // Nor send a real email.
      SMTP_URL: '',
      ASSISTANT_DAILY_QUESTIONS: '3',
    },
  },
})
