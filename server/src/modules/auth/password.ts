import { randomBytes } from 'node:crypto'
import { argon2id, hash, needsRehash, verify } from 'argon2'

// OWASP Password Storage Cheat Sheet: Argon2id with 19 MiB of memory, 2 passes, 1 lane.
const COST = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const

export function hashPassword(password: string): Promise<string> {
  return hash(password, { type: argon2id, ...COST })
}

/** False for a wrong password and for a hash Argon2 cannot read. */
export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password)
  } catch {
    return false
  }
}

/** True when the hash was made with older cost settings and should be redone at sign-in. */
export function passwordNeedsRehash(passwordHash: string): boolean {
  return needsRehash(passwordHash, COST)
}

let dummyHash: Promise<string> | undefined

/**
 * Takes as long as checking a real password, so the response time of a failed sign-in
 * doesn't reveal whether an account exists for that email.
 */
export async function spendPasswordCheck(password: string): Promise<void> {
  dummyHash ??= hashPassword(randomBytes(16).toString('hex'))
  await verifyPassword(await dummyHash, password)
}
