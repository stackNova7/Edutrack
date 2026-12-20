import { z } from 'zod'
import { DateSchema } from '../../utils/due.js'

export const MAX_NOTE = 2000

const Note = z
  .string({ error: 'Write some text, or leave it empty.' })
  .trim()
  .max(MAX_NOTE, `Keep it to ${MAX_NOTE} characters.`)

export const SaveReviewSchema = z.object({
  wentWell: Note.default(''),
  toChange: Note.default(''),
  nextFocus: Note.default(''),
})

export const WeekParamSchema = z.object({ weekOf: DateSchema })
