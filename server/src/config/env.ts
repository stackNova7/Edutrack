import { config } from 'dotenv'
import { z } from 'zod'

// Values already set in the environment (by the host or by Vitest) win over .env.
config({ quiet: true })

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  CLIENT_ORIGIN: z.url().default('http://localhost:5173'),
})

const parsed = EnvSchema.safeParse(process.env)

if (!parsed.success) {
  console.error(
    `The server could not start because some environment variables are missing or invalid.\n` +
      `Copy server/.env.example to server/.env and check these values:\n` +
      z.prettifyError(parsed.error),
  )
  process.exit(1)
}

export const env = parsed.data
export type Env = typeof env
