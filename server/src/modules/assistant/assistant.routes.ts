import { type Request, Router } from 'express'
import { prisma } from '../../lib/prisma.js'
import { AppError } from '../../utils/app-error.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { readPreferences } from '../users/preferences.js'
import { AiLimitError, type AiService } from './ai-service.js'
import { answer, todayFor } from './answer.js'
import { AskSchema } from './assistant.schemas.js'
import { DAILY_QUESTIONS, questionsLeft, returnQuestion, takeQuestion } from './usage.js'

/** An answer can take several requests to the AI service; this is for all of them together. */
const LONGEST_WAIT = 60_000

async function isTurnedOn(req: Request): Promise<boolean> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: currentAuth(req).userId },
    select: { preferences: true },
  })
  return readPreferences(user.preferences).assistant
}

const failed = () =>
  new AppError(502, 'ASSISTANT_FAILED', 'The assistant couldn’t answer that. Please try again.')

function busy({ retryAfterSeconds }: AiLimitError) {
  const minutes = Math.ceil((retryAfterSeconds ?? Infinity) / 60)
  const when =
    minutes <= 1
      ? 'in a minute'
      : minutes < 60
        ? `in ${minutes} minutes`
        : 'later today or tomorrow'
  return new AppError(
    503,
    'ASSISTANT_BUSY',
    `The assistant has answered all it can for now. Try again ${when}.`,
  )
}

/** Without an AI service the routes still answer, and say that there is no assistant. */
export function createAssistantRouter(ai: AiService | null): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    res.json({
      isAvailable: ai !== null,
      dailyQuestions: DAILY_QUESTIONS,
      questionsLeft: await questionsLeft(userId, todayFor(timeZone)),
    })
  })

  // Answers a question. It saves nothing but the count: not the conversation, and no changes.
  router.post('/messages', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const { messages } = AskSchema.parse(req.body)
    if (!ai) {
      throw new AppError(503, 'ASSISTANT_UNAVAILABLE', 'The assistant isn’t set up here.')
    }
    if (!(await isTurnedOn(req))) {
      throw new AppError(403, 'ASSISTANT_OFF', 'Turn the assistant on in Settings first.')
    }
    const today = todayFor(timeZone)
    if (!(await takeQuestion(userId, today))) {
      throw new AppError(
        429,
        'NO_QUESTIONS_LEFT',
        `You’ve asked today’s ${DAILY_QUESTIONS} questions. You can ask more tomorrow.`,
      )
    }

    // Closing the page stops the work.
    const left = new AbortController()
    res.on('close', () => left.abort())
    try {
      const { text, suggestions } = await answer({
        ai,
        userId,
        timeZone,
        messages,
        signal: AbortSignal.any([left.signal, AbortSignal.timeout(LONGEST_WAIT)]),
      })
      res.json({ text, suggestions, questionsLeft: await questionsLeft(userId, today) })
    } catch (error) {
      if (left.signal.aborted) return
      await returnQuestion(userId, today)
      if (error instanceof AiLimitError) throw busy(error)
      req.log.error({ err: error }, 'The assistant failed')
      throw failed()
    }
  })

  return router
}
