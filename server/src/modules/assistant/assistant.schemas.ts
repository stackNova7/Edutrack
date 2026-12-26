import { z } from 'zod'

export const MAX_QUESTION = 1000
/** Enough to follow up on; older messages cost tokens and rarely matter. */
export const MAX_MESSAGES = 13

const MessageSchema = z.discriminatedUnion('from', [
  z.object({
    from: z.literal('student'),
    text: z
      .string({ error: 'Write a question.' })
      .trim()
      .min(1, 'Write a question.')
      .max(MAX_QUESTION, 'Keep questions to 1,000 characters or fewer.'),
  }),
  z.object({ from: z.literal('assistant'), text: z.string().max(8000) }),
])

/** The conversation so far, ending with the new question. The server keeps none of it. */
export const AskSchema = z.object({
  messages: z
    .array(MessageSchema)
    .min(1, 'Write a question.')
    .max(MAX_MESSAGES, `Send the last ${MAX_MESSAGES} messages at most.`)
    .refine((messages) => messages.at(-1)?.from === 'student', 'End with a question.'),
})
export type ChatMessage = z.infer<typeof MessageSchema>
