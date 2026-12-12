import { spawnSync } from 'node:child_process'

/** Brings the test database up to the latest migration before any test runs. */
export default function setup(): void {
  const url = process.env.TEST_DATABASE_URL
  if (!url) {
    throw new Error('TEST_DATABASE_URL is not set. Copy server/.env.example to server/.env.')
  }

  const result = spawnSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: url },
    encoding: 'utf8',
    shell: true,
  })
  if (result.status === 0) return

  const output = `${result.stdout}\n${result.stderr}`
  throw new Error(
    output.includes('P1001')
      ? 'The test database is not running. Start it with: npm run db:up'
      : `Could not migrate the test database:\n${output}`,
  )
}
