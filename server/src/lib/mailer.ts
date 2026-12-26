import { createTransport } from 'nodemailer'
import { env } from '../config/env.js'
import { logger } from './logger.js'

export interface Email {
  to: string
  subject: string
  text: string
}

export interface Mailer {
  send(email: Email): Promise<void>
}

/**
 * Sends through the mail server in SMTP_URL. Without one, development writes emails to the log,
 * so their links can be tried, and anywhere else there is no mailer.
 */
export function mailerFromEnv(): Mailer | null {
  const { SMTP_URL, EMAIL_FROM } = env
  if (SMTP_URL && EMAIL_FROM) {
    const transport = createTransport(SMTP_URL, { from: EMAIL_FROM })
    return {
      async send(email) {
        await transport.sendMail(email)
      },
    }
  }
  if (env.NODE_ENV !== 'development') return null
  return {
    send({ to, subject, text }) {
      logger.info(
        `No mail server is set up, so this email was not sent.\nTo: ${to}\n${subject}\n\n${text}`,
      )
      return Promise.resolve()
    },
  }
}
