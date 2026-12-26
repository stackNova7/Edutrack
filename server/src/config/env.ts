import { config } from 'dotenv'
import { z } from 'zod'

// Values already set in the environment (by the host or by Vitest) win over .env.
config({ quiet: true })

/** The placeholder in .env.example. Fine on a laptop, refused in production. */
const EXAMPLE_JWT_SECRET = 'dev-only-secret-replace-me-before-deploying-0000'

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /** Only the reminder worker connects to it. */
    REDIS_URL: z.url({ protocol: /^rediss?$/ }).default('redis://localhost:6379'),
    CLIENT_ORIGIN: z.url().default('http://localhost:5173'),
    /** The built client. With it, the API serves the whole site; Vite does that in development. */
    CLIENT_DIST: z.string().trim().optional(),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long.'),
    // The AI service behind the assistant. Without a key there is no assistant.
    AI_API_KEY: z.string().trim().optional(),
    AI_BASE_URL: z.url({ protocol: /^https?$/ }).default('https://api.groq.com/openai/v1'),
    AI_MODEL: z.string().min(1).default('openai/gpt-oss-120b'),
    /** How many questions each person can ask a day. */
    ASSISTANT_DAILY_QUESTIONS: z.coerce.number().int().min(1).max(1000).default(10),
    // The mail server for "forgot password" emails, and who they come from.
    SMTP_URL: z.union([z.literal(''), z.url({ protocol: /^smtps?$/ })]).optional(),
    EMAIL_FROM: z.string().trim().optional(),
    // Proxies between the internet and this server (0 locally, usually 1 behind a host's load
    // balancer). Rate limits read the client IP from X-Forwarded-For only through these hops.
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.JWT_SECRET !== EXAMPLE_JWT_SECRET, {
    path: ['JWT_SECRET'],
    message: 'JWT_SECRET is still the example value. Generate a new one before deploying.',
  })
  .refine((env) => !env.SMTP_URL || env.EMAIL_FROM, {
    path: ['EMAIL_FROM'],
    message: 'EMAIL_FROM is needed with SMTP_URL, such as EduTrack <hello@example.com>.',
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
