import { config } from 'dotenv'
import { defineConfig } from 'vitest/config'

config({ quiet: true })

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Tests always use the separate edutrack_test database, never development data.
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? '',
    },
  },
})
