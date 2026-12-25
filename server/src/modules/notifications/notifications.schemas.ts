import { z } from 'zod'

export const MarkReadSchema = z.object({
  ids: z
    .array(z.uuid({ error: 'Use notification ids.' }), { error: 'Send a list of ids.' })
    .min(1, 'Send at least one id.')
    .max(200, 'Send up to 200 ids at a time.'),
})
