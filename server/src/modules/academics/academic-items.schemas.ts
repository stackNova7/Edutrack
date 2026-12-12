import { z } from 'zod'
import { AcademicItemType, AcademicStatus } from '../../generated/prisma/client.js'
import { DueSchema } from '../../utils/due.js'
import {
  dueRangeError,
  dueRangeInOrder,
  idListParam,
  listParam,
  listQueryFields,
} from '../../utils/list-query.js'

export const MAX_LINKS = 20

const TypeSchema = z.enum(AcademicItemType, {
  error: 'Use one of: assignment, exam, project, lab_record, practical.',
})
const StatusSchema = z.enum(AcademicStatus, {
  error: 'Use one of: todo, in_progress, submitted, completed.',
})

const TitleSchema = z
  .string({ error: 'Give it a title.' })
  .trim()
  .min(1, 'Give it a title.')
  .max(200, 'Keep the title to 200 characters or fewer.')

// Null or an empty string clears these.
const InstructionsSchema = z
  .string({ error: 'The instructions must be text.' })
  .trim()
  .max(5000, 'Keep the instructions to 5,000 characters or fewer.')
  .nullable()
const NotesSchema = z
  .string({ error: 'The notes must be text.' })
  .trim()
  .max(10_000, 'Keep the notes to 10,000 characters or fewer.')
  .nullable()

const SubjectIdSchema = z.uuid({ error: 'Choose one of your subjects.' }).nullable()

const LinkSchema = z.object({
  title: z
    .string({ error: 'The link title must be text.' })
    .trim()
    .max(120, 'Keep link titles to 120 characters or fewer.')
    .nullish(),
  // Only web links: a "javascript:" address would run code when someone clicks it.
  url: z
    .string({ error: 'Add the link address.' })
    .trim()
    .max(2000, 'Keep link addresses to 2,000 characters or fewer.')
    .pipe(
      z.url({
        protocol: /^https?$/,
        error: 'Use a full web address starting with https:// or http://.',
      }),
    ),
})
const LinksSchema = z.array(LinkSchema).max(MAX_LINKS, `Add up to ${MAX_LINKS} links.`)

export const CreateAcademicItemSchema = z.object({
  type: TypeSchema,
  title: TitleSchema,
  subjectId: SubjectIdSchema.optional(),
  instructions: InstructionsSchema.optional(),
  notes: NotesSchema.optional(),
  status: StatusSchema.default('todo'),
  due: DueSchema.nullable().optional(),
  links: LinksSchema.default([]),
})

export const UpdateAcademicItemSchema = z
  .object({
    type: TypeSchema.optional(),
    title: TitleSchema.optional(),
    subjectId: SubjectIdSchema.optional(),
    instructions: InstructionsSchema.optional(),
    notes: NotesSchema.optional(),
    status: StatusSchema.optional(),
    due: DueSchema.nullable().optional(),
    /** The full list of links: it replaces the saved one. */
    links: LinksSchema.optional(),
  })
  .refine(
    (input) => Object.values(input).some((value) => value !== undefined),
    'Nothing to update: send at least one field.',
  )

export const AcademicListQuerySchema = z
  .object({
    ...listQueryFields,
    type: listParam(TypeSchema),
    status: listParam(StatusSchema),
    subjectId: idListParam('subject'),
    sort: z
      .enum(['due', 'completed', 'created', 'updated'], {
        error: 'Use one of: due, completed, created, updated.',
      })
      .default('due'),
  })
  .refine(dueRangeInOrder, dueRangeError)
export type AcademicListQuery = z.infer<typeof AcademicListQuerySchema>
