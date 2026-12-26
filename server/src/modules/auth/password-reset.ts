import { env } from '../../config/env.js'
import type { Mailer } from '../../lib/mailer.js'
import { prisma } from '../../lib/prisma.js'
import { hashPassword } from './password.js'
import { hashRefreshToken as hashToken, newRefreshToken as newToken } from './tokens.js'

const HOUR_MS = 60 * 60 * 1000

/** Emails a link for choosing a new password, if the address belongs to an account. */
export async function sendPasswordReset(mailer: Mailer, email: string, now: Date): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true } })
  if (!user) return

  const token = newToken()
  await prisma.passwordReset.deleteMany({ where: { expiresAt: { lte: now } } })
  await prisma.passwordReset.create({
    data: {
      tokenHash: hashToken(token),
      userId: user.id,
      expiresAt: new Date(now.getTime() + HOUR_MS),
    },
  })

  // After the #, so the browser never sends the secret to a server where a log could keep it.
  const link = `${new URL('/reset-password', env.CLIENT_ORIGIN).href}#${token}`
  await mailer.send({
    to: email,
    subject: 'Choose a new EduTrack password',
    text: [
      `Hello ${user.name},`,
      'Someone asked for a new password for your EduTrack account. To choose one, open this link within an hour:',
      link,
      'If it wasn’t you, you can ignore this email. Your password stays as it is.',
    ].join('\n\n'),
  })
}

/**
 * Swaps the secret from a link for a new password and signs the account out everywhere. Returns
 * the account's email address, or null when the link is wrong, too old or already used.
 */
export async function resetPassword(
  token: string,
  password: string,
  now: Date,
): Promise<string | null> {
  const tokenHash = hashToken(token)
  const reset = await prisma.passwordReset.findUnique({ where: { tokenHash } })
  if (!reset || reset.expiresAt <= now) return null
  const passwordHash = await hashPassword(password)

  return prisma.$transaction(async (tx) => {
    // Of two requests with the same link, only the one that deletes it goes on.
    const used = await tx.passwordReset.deleteMany({ where: { tokenHash } })
    if (used.count === 0) return null
    const { userId } = reset
    // Older links stop working too, and so does every device: one of them may not be theirs.
    await tx.passwordReset.deleteMany({ where: { userId } })
    await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } })
    const user = await tx.user.update({
      where: { id: userId },
      data: { passwordHash },
      select: { email: true },
    })
    return user.email
  })
}
