import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { addDays, toDate } from '../../lib/time-zones.js'
import { DateSchema } from '../../utils/due.js'
import { academicItemSelect, toAcademicItemView } from '../academics/academic-item.view.js'
import { academicOrderBy, academicWhere } from '../academics/academic-filters.js'
import { AcademicListQuerySchema } from '../academics/academic-items.schemas.js'
import { blockSelect, toBlockView } from '../schedule/block.view.js'
import { occurrences, patternOf } from '../schedule/occurrences.js'
import { taskOrderBy, taskWhere } from '../tasks/task-filters.js'
import { taskSelect, toTaskView } from '../tasks/task.view.js'
import { TaskListQuerySchema } from '../tasks/tasks.schemas.js'
import type { AiTool } from './ai-service.js'

// What the assistant can look up. Every query is limited to the signed-in person, whatever the
// model asks for. Descriptions, notes and links are never sent to the AI service.

export type FoundWork =
  | { kind: 'task'; work: ReturnType<typeof toTaskView> }
  | { kind: 'academic'; work: ReturnType<typeof toAcademicItemView> }

export interface PlannerContext {
  userId: string
  timeZone: string
  now: Date
  /** Work found while answering, by the short name the model sees in place of its id. */
  found: Map<string, FoundWork>
}

const MOST_ROWS = 25
const MOST_DAYS = 14

const nullToMissing = (value: unknown) => value ?? undefined
/** Models often send null for "not given". */
export const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(nullToMissing, schema.optional())

const FindWorkSchema = z.object({
  kind: optional(z.enum(['any', 'task', 'coursework'])),
  when: optional(z.enum(['any', 'today', 'overdue', 'upcoming'])),
  days: optional(z.int().min(1).max(90)),
  status: optional(z.enum(['open', 'done', 'any'])),
  text: optional(z.string().trim().max(100)),
})

const PlannedBlocksSchema = z.object({ from: DateSchema, to: DateSchema })

export const LOOKUP_TOOLS: AiTool[] = [
  {
    name: 'find_work',
    description:
      'Lists tasks and coursework, soonest due first. Each has a ref to use in suggest_changes.',
    parameters: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['any', 'task', 'coursework'] },
        when: {
          type: 'string',
          enum: ['any', 'today', 'overdue', 'upcoming'],
          description: 'upcoming: due in the days after today',
        },
        days: { type: 'integer', description: 'For upcoming, 1 to 90. Default 7' },
        status: { type: 'string', enum: ['open', 'done', 'any'], description: 'Default open' },
        text: { type: 'string', description: 'Words in the title' },
      },
    },
  },
  {
    name: 'planned_blocks',
    description: `Lists planned time blocks, up to ${MOST_DAYS} days at once.`,
    parameters: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'YYYY-MM-DD' },
        to: { type: 'string', description: 'YYYY-MM-DD' },
      },
      required: ['from', 'to'],
    },
  },
]

const STATUSES = {
  task: { open: 'todo,in_progress', done: 'completed', any: '' },
  academic: { open: 'todo,in_progress', done: 'submitted,completed', any: '' },
}

const dueText = (due: { date: string; time: string | null } | null) =>
  due && [due.date, due.time].filter(Boolean).join(' ')

export async function findWork(context: PlannerContext, input: unknown) {
  const { kind = 'any', when = 'any', days, status = 'open', text } = FindWorkSchema.parse(input)
  const { userId, timeZone, now } = context
  const query = {
    q: text || undefined,
    view: when === 'any' ? undefined : when,
    days,
    limit: MOST_ROWS,
  }

  const tasksWhere = () => {
    const parsed = TaskListQuerySchema.parse({ ...query, status: STATUSES.task[status] })
    const where = taskWhere(userId, parsed, timeZone, now)
    return Promise.all([
      prisma.task.findMany({
        where,
        orderBy: taskOrderBy(parsed),
        take: MOST_ROWS,
        select: taskSelect,
      }),
      prisma.task.count({ where }),
    ])
  }
  const itemsWhere = () => {
    const parsed = AcademicListQuerySchema.parse({ ...query, status: STATUSES.academic[status] })
    const where = academicWhere(userId, parsed, timeZone, now)
    return Promise.all([
      prisma.academicItem.findMany({
        where,
        orderBy: academicOrderBy(parsed),
        take: MOST_ROWS,
        select: academicItemSelect,
      }),
      prisma.academicItem.count({ where }),
    ])
  }
  const [[tasks, taskCount], [items, itemCount]] = await Promise.all([
    kind === 'coursework' ? ([[], 0] as const) : tasksWhere(),
    kind === 'task' ? ([[], 0] as const) : itemsWhere(),
  ])

  const found: FoundWork[] = [
    ...tasks.map((task) => ({ kind: 'task' as const, work: toTaskView(task, timeZone, now) })),
    ...items.map((item) => ({
      kind: 'academic' as const,
      work: toAcademicItemView(item, timeZone, now),
    })),
  ]
  // Work without a due date comes last.
  const dueAt = ({ work }: FoundWork) => work.due?.at.getTime() ?? Infinity
  const shown = found
    .sort((a, b) => (dueAt(a) === dueAt(b) ? 0 : dueAt(a) - dueAt(b)))
    .slice(0, MOST_ROWS)

  return {
    total: taskCount + itemCount,
    shown: shown.length,
    work: shown.map((entry) => ({ ref: refFor(context, entry), ...describe(entry) })),
  }
}

/** The same work keeps its ref through one answer. */
function refFor({ found }: PlannerContext, entry: FoundWork): string {
  for (const [ref, { work }] of found) if (work.id === entry.work.id) return ref
  const ref = `${entry.kind === 'task' ? 't' : 'c'}${found.size + 1}`
  found.set(ref, entry)
  return ref
}

function describe({ kind, work }: FoundWork) {
  const basics = {
    title: work.title,
    due: dueText(work.due),
    status: work.status,
    ...(work.isOverdue && { late: true }),
  }
  return kind === 'task'
    ? {
        kind: 'task',
        ...basics,
        priority: work.priority,
        ...(work.category && { category: work.category.name }),
        ...(work.repeat && { repeats: true }),
      }
    : { kind: work.type, ...basics, ...(work.subject && { subject: work.subject.name }) }
}

export async function plannedBlocks({ userId }: PlannerContext, input: unknown) {
  const { from, to: asked } = PlannedBlocksSchema.parse(input)
  const last = addDays(from, MOST_DAYS - 1)
  const to = asked < last ? asked : last
  const blocks = await prisma.scheduleBlock.findMany({
    where: {
      userId,
      startsOn: { lte: toDate(to) },
      OR: [{ endsOn: null }, { endsOn: { gte: toDate(from) } }],
    },
    select: {
      ...blockSelect,
      days: {
        where: { date: { gte: toDate(from), lte: toDate(to) } },
        select: { date: true, state: true },
      },
    },
  })
  const planned = blocks
    .flatMap((block) =>
      occurrences(patternOf(block), block.days, from, to).map((day) => toBlockView(block, day)),
    )
    .sort((a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`))
  return {
    to,
    total: planned.length,
    blocks: planned.slice(0, MOST_ROWS * 2).map(({ date, start, end, title, isCompleted }) => ({
      date,
      start,
      end,
      title,
      ...(isCompleted && { done: true }),
    })),
  }
}

/** The names the model can file new work under. */
export async function plannerNames(userId: string) {
  const [categories, subjects] = await Promise.all([
    prisma.category.findMany({
      where: { userId },
      orderBy: { position: 'asc' },
      select: { id: true, name: true },
    }),
    prisma.subject.findMany({
      where: { userId },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
  ])
  return { categories, subjects }
}
export type PlannerNames = Awaited<ReturnType<typeof plannerNames>>
