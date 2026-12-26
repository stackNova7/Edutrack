import { env } from '../../config/env.js'
import { prisma } from '../../lib/prisma.js'
import { fromDate, toDate } from '../../lib/time-zones.js'

export const DAILY_QUESTIONS = env.ASSISTANT_DAILY_QUESTIONS

/** How many questions someone can still ask today. */
export async function questionsLeft(userId: string, today: string): Promise<number> {
  const usage = await prisma.assistantUsage.findUnique({ where: { userId } })
  const asked = usage && fromDate(usage.date) === today ? usage.questions : 0
  return Math.max(0, DAILY_QUESTIONS - asked)
}

/**
 * Counts a question before it is asked, in one statement, so several at once can't get past
 * the limit. False when today's are used up.
 */
export async function takeQuestion(userId: string, today: string): Promise<boolean> {
  const date = toDate(today)
  const changed = await prisma.$executeRaw`
    INSERT INTO "AssistantUsage" ("userId", "date", "questions")
    VALUES (${userId}::uuid, ${date}::date, 1)
    ON CONFLICT ("userId") DO UPDATE SET
      "questions" = CASE WHEN "AssistantUsage"."date" = EXCLUDED."date"
        THEN "AssistantUsage"."questions" + 1 ELSE 1 END,
      "date" = EXCLUDED."date"
    WHERE "AssistantUsage"."date" <> EXCLUDED."date"
      OR "AssistantUsage"."questions" < ${DAILY_QUESTIONS}`
  return changed > 0
}

/** Gives a question back when no answer came. */
export async function returnQuestion(userId: string, today: string): Promise<void> {
  await prisma.assistantUsage.updateMany({
    where: { userId, date: toDate(today), questions: { gt: 0 } },
    data: { questions: { decrement: 1 } },
  })
}
