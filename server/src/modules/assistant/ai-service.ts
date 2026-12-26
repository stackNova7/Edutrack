import { z } from 'zod'
import { env } from '../../config/env.js'

// The only file that knows which AI service answers. Groq, and most others, take the
// "chat completions" format, so changing service is usually a change of address, key and model.

export interface ToolCall {
  id: string
  type: 'function'
  /** `arguments` is JSON written by the model, so it can be wrong in any way. */
  function: { name: string; arguments: string }
}

export type AiMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string }

export interface AiTool {
  name: string
  description: string
  /** JSON Schema of its arguments. */
  parameters: Record<string, unknown>
}

export interface AiRequest {
  messages: AiMessage[]
  tools: AiTool[]
  /** False asks for words only, so a conversation with tools always comes to an end. */
  mayUseTools: boolean
  signal: AbortSignal
}

export interface AiReply {
  text: string
  toolCalls: ToolCall[]
}

export interface AiService {
  complete(request: AiRequest): Promise<AiReply>
}

/** The service turned a request down because a limit was reached. */
export class AiLimitError extends Error {
  constructor(readonly retryAfterSeconds: number | null) {
    super('The AI service has reached a limit')
  }
}

const TIMEOUT = 30_000

const AnswerSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullish(),
          tool_calls: z
            .array(
              z.object({
                id: z.string(),
                function: z.object({ name: z.string(), arguments: z.string() }),
              }),
            )
            .nullish(),
        }),
      }),
    )
    .min(1),
})

interface Settings {
  url: string
  key: string
  model: string
}

export function createAiService({ url, key, model }: Settings): AiService {
  return {
    async complete({ messages, tools, mayUseTools, signal }) {
      const res = await fetch(`${url}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages,
          tools: tools.map((tool) => ({ type: 'function', function: tool })),
          tool_choice: mayUseTools ? 'auto' : 'none',
          max_completion_tokens: 1500,
          // Short thinking: the free plan counts it towards its limits.
          reasoning_effort: 'low',
        }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)]),
      })
      if (res.status === 429) {
        const seconds = Number(res.headers.get('retry-after') ?? NaN)
        throw new AiLimitError(Number.isFinite(seconds) ? seconds : null)
      }
      // The body can repeat what the student wrote, so it stays out of the error and the logs.
      if (!res.ok) throw new Error(`The AI service answered ${res.status}`)

      const message = AnswerSchema.parse(await res.json()).choices[0]?.message
      return {
        text: message?.content?.trim() ?? '',
        toolCalls: (message?.tool_calls ?? []).map((call) => ({ ...call, type: 'function' })),
      }
    },
  }
}

/** The service set up in the environment, or null without a key: then there is no assistant. */
export const aiServiceFromEnv = (): AiService | null =>
  env.AI_API_KEY
    ? createAiService({ url: env.AI_BASE_URL, key: env.AI_API_KEY, model: env.AI_MODEL })
    : null
