import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { AcademicItemType, AcademicStatus, TaskPriority } from '../../generated/prisma/client.js'
import type { DueInput } from '../../utils/due.js'
import {
  CreateAcademicItemSchema,
  UpdateAcademicItemSchema,
} from '../academics/academic-items.schemas.js'
import { statusFitsType } from '../academics/academic-status.js'
import { CreateTaskSchema, UpdateTaskSchema } from '../tasks/tasks.schemas.js'
import type { AiTool } from './ai-service.js'
import {
  type FoundWork,
  optional,
  type PlannerContext,
  type PlannerNames,
} from './planner-tools.js'

// The assistant never saves anything. It suggests; the student says yes in the app, and the app
// sends `input` through the same routes, with the same checks, as if they had typed it.

export const MAX_SUGGESTIONS = 10

export interface Suggestion {
  id: string
  action: 'add' | 'change'
  kind: 'task' | 'academic'
  /** The work to change; null for something new. */
  workId: string | null
  /** What it is called now or, when new, what it will be called. */
  title: string
  /** For coursework. */
  type: AcademicItemType | null
  fields: SuggestedField[]
  /** The body for POST or PATCH on /tasks or /academic-items. */
  input: Record<string, unknown>
}

type Value = string | DueInput | null
export interface SuggestedField {
  field: 'title' | 'due' | 'priority' | 'status' | 'category' | 'subject'
  /** null for new work, and for something that is empty now. */
  from: Value
  to: Value
}

const NONE = 'none'
const KINDS = ['task', ...Object.values(AcademicItemType)] as const

const ChangeSchema = z.object({
  action: z.enum(['add', 'change']),
  ref: optional(z.string()),
  kind: optional(z.enum(KINDS)),
  title: optional(z.string()),
  date: optional(z.string()),
  time: optional(z.string()),
  priority: optional(z.enum(TaskPriority)),
  status: optional(z.enum(AcademicStatus)),
  category: optional(z.string()),
  subject: optional(z.string()),
})
type Change = z.infer<typeof ChangeSchema>
const SuggestSchema = z.object({ changes: z.array(z.unknown()).min(1).max(MAX_SUGGESTIONS) })

const text = (description?: string) => ({ type: 'string', ...(description && { description }) })

export const SUGGEST_TOOL: AiTool = {
  name: 'suggest_changes',
  description:
    'Shows the student changes to accept or decline. Put them all in one call. Nothing is saved until they accept. Leave out what stays the same.',
  parameters: {
    type: 'object',
    properties: {
      changes: {
        type: 'array',
        maxItems: MAX_SUGGESTIONS,
        items: {
          type: 'object',
          properties: {
            action: { type: 'string', enum: ['add', 'change'] },
            ref: text('For change: the ref from find_work'),
            kind: { type: 'string', enum: KINDS, description: 'For add' },
            title: text('Required for add'),
            date: text('Due date, YYYY-MM-DD, or none to clear it'),
            time: text('Due time, HH:MM, or none for any time that day'),
            priority: {
              type: 'string',
              enum: Object.values(TaskPriority),
              description: 'Tasks only',
            },
            status: {
              type: 'string',
              enum: Object.values(AcademicStatus),
              description: 'submitted is for coursework only, not exams',
            },
            category: text('Tasks only: a category name, or none'),
            subject: text('Coursework only: a subject name, or none'),
          },
          required: ['action'],
        },
      },
    },
    required: ['changes'],
  },
}

/** Something the model got wrong. It reads the message and can try again. */
class SuggestionError extends Error {}

/** What the model reads back about a failed check. */
export function problemWith(error: unknown): string | null {
  if (error instanceof SuggestionError) return error.message
  if (error instanceof z.ZodError) {
    return error.issues.map(({ path, message }) => [...path, message].join(': ')).join('; ')
  }
  return null
}

/** Checks every change the model asks for. The good ones become suggestions. */
export function readSuggestions(context: PlannerContext, names: PlannerNames, input: unknown) {
  const { changes } = SuggestSchema.parse(input)
  const suggestions: Suggestion[] = []
  const problems: string[] = []
  changes.forEach((raw, index) => {
    try {
      const change = ChangeSchema.parse(raw)
      suggestions.push(
        change.action === 'add' ? suggestNew(change, names) : suggestChange(context, change, names),
      )
    } catch (error) {
      const problem = problemWith(error)
      if (problem === null) throw error
      problems.push(`Change ${index + 1}: ${problem}`)
    }
  })
  return { suggestions, problems }
}

function suggestNew(change: Change, names: PlannerNames): Suggestion {
  if (!change.kind) throw new SuggestionError('Say what kind to add.')
  const isTask = change.kind === 'task'
  const type = change.kind === 'task' ? null : change.kind
  const due = dueAfter(change, null) ?? undefined
  const group = groupFor(isTask, change, names)
  checkFits(type, change)

  const shared = { title: change.title, ...(due && { due }), status: change.status }
  const input = isTask
    ? CreateTaskSchema.pick({
        title: true,
        status: true,
        priority: true,
        categoryId: true,
        due: true,
      }).parse({ ...shared, priority: change.priority, categoryId: group?.id })
    : CreateAcademicItemSchema.pick({
        type: true,
        title: true,
        status: true,
        subjectId: true,
        due: true,
      }).parse({ ...shared, type, subjectId: group?.id })

  const fields: SuggestedField[] = []
  if (due) fields.push({ field: 'due', from: null, to: due })
  if (change.priority) fields.push({ field: 'priority', from: null, to: change.priority })
  if (change.status && change.status !== 'todo') {
    fields.push({ field: 'status', from: null, to: change.status })
  }
  if (group?.name) {
    fields.push({ field: isTask ? 'category' : 'subject', from: null, to: group.name })
  }
  return {
    id: randomUUID(),
    action: 'add',
    kind: isTask ? 'task' : 'academic',
    workId: null,
    title: input.title,
    type,
    fields,
    input,
  }
}

function suggestChange(context: PlannerContext, change: Change, names: PlannerNames): Suggestion {
  const found = context.found.get(change.ref ?? '')
  if (!found) throw new SuggestionError('Unknown ref. Use find_work first, then its ref.')
  const { kind, work } = found
  const isTask = kind === 'task'
  const type = isTask ? null : found.work.type
  checkFits(type, change)

  const fields: SuggestedField[] = []
  const wanted: Record<string, unknown> = {}
  const add = (field: SuggestedField['field'], from: Value, to: Value) =>
    fields.push({ field, from, to })

  if (change.title !== undefined && change.title.trim() !== work.title) {
    wanted.title = change.title
    add('title', work.title, change.title.trim())
  }
  const now = work.due && { date: work.due.date, time: work.due.time }
  const due = dueAfter(change, now)
  if (
    due !== undefined &&
    (due?.date !== now?.date || (due?.time ?? null) !== (now?.time ?? null))
  ) {
    if (due === null && found.kind === 'task' && found.work.repeat) {
      throw new SuggestionError('This task repeats, so it needs a due date.')
    }
    wanted.due = due
    add('due', now, due)
  }
  if (found.kind === 'task' && change.priority && change.priority !== found.work.priority) {
    wanted.priority = change.priority
    add('priority', found.work.priority, change.priority)
  }
  if (change.status && change.status !== work.status) {
    wanted.status = change.status
    add('status', work.status, change.status)
  }
  const group = groupFor(isTask, change, names)
  const groupNow = groupOf(found)
  if (group && group.id !== (groupNow?.id ?? null)) {
    wanted[isTask ? 'categoryId' : 'subjectId'] = group.id
    add(isTask ? 'category' : 'subject', groupNow?.name ?? null, group.name)
  }
  if (fields.length === 0) throw new SuggestionError('It is already like that.')

  return {
    id: randomUUID(),
    action: 'change',
    kind,
    workId: work.id,
    title: work.title,
    type,
    fields,
    input: isTask ? UpdateTaskSchema.parse(wanted) : UpdateAcademicItemSchema.parse(wanted),
  }
}

const groupOf = (found: FoundWork) =>
  found.kind === 'task' ? found.work.category : found.work.subject

function checkFits(type: AcademicItemType | null, { priority, status }: Change) {
  if (type === null && status === 'submitted') {
    throw new SuggestionError('Tasks are completed, not submitted.')
  }
  if (type !== null && priority) throw new SuggestionError('Only tasks have a priority.')
  if (type !== null && status && !statusFitsType(type, status)) {
    throw new SuggestionError('An exam can’t be submitted. Use completed.')
  }
}

/**
 * The due date a change leads to: undefined leaves it, null clears it. "Move it to Friday" keeps
 * the time, and "make it 5 pm" keeps the day.
 */
function dueAfter({ date, time }: Change, now: DueInput | null): DueInput | null | undefined {
  if (date === undefined && time === undefined) return undefined
  if (date === NONE) return null
  const day = date ?? now?.date
  if (!day) throw new SuggestionError('A time needs a date too.')
  return { date: day, time: time === NONE ? null : (time ?? now?.time ?? null) }
}

/** The category or subject a change names; its id is null for "none". */
function groupFor(isTask: boolean, change: Change, { categories, subjects }: PlannerNames) {
  const [name, wrong, groups, word] = isTask
    ? ([change.category, change.subject, categories, 'category'] as const)
    : ([change.subject, change.category, subjects, 'subject'] as const)
  if (wrong !== undefined && wrong !== NONE) {
    throw new SuggestionError(
      isTask
        ? 'Tasks have a category, not a subject.'
        : 'Coursework has a subject, not a category.',
    )
  }
  if (name === undefined) return undefined
  if (name === NONE) return { id: null, name: null }
  const group = groups.find((one) => one.name.toLowerCase() === name.trim().toLowerCase())
  if (!group) throw new SuggestionError(`There is no ${word} called “${name}”. Leave it out.`)
  return group
}
