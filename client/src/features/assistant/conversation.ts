import { statusesFor, TYPE_LABELS } from '@/features/academics/labels'
import { PRIORITY_LABELS, STATUS_LABELS } from '@/features/tasks/labels'
import { dueLabel } from '@/lib/dates'
import type { ChatMessage, SuggestedField, Suggestion, TaskPriority, TaskStatus } from '@/lib/types'

export type Outcome =
  | { state: 'saving' }
  | { state: 'saved'; workId: string }
  | { state: 'declined' }
  | { state: 'failed'; message: string }

export type Outcomes = Record<string, Outcome | undefined>

/** One question and what came of it. */
export interface Turn {
  id: number
  question: string
  answer?: { text: string; suggestions: Suggestion[] }
  /** Why no answer came. */
  failure?: string
}

/** The API takes this many messages, the new question included. */
const MOST_MESSAGES = 13

const outcomeNote = (outcome: Outcome | undefined) =>
  outcome?.state === 'saved'
    ? 'accepted'
    : outcome?.state === 'declined'
      ? 'declined'
      : 'not answered yet'

const plain = (value: SuggestedField['to']) =>
  value === null
    ? 'none'
    : typeof value === 'string'
      ? value
      : [value.date, value.time].filter(Boolean).join(' ')

/** What the assistant is told it suggested, so "make it an hour later" makes sense to it. */
const suggestionNote = ({ action, title, fields, id }: Suggestion, outcomes: Outcomes) =>
  `[Suggested: ${action} “${title}”${fields.map(({ field, to }) => `, ${field} ${plain(to)}`).join('')}. ${outcomeNote(outcomes[id])}.]`

/** The conversation to send with a new question. Questions that got no answer are left out. */
export function historyFor(turns: Turn[], outcomes: Outcomes, question: string): ChatMessage[] {
  const before = turns.flatMap(({ question, answer }): ChatMessage[] =>
    answer
      ? [
          { from: 'student', text: question },
          {
            from: 'assistant',
            text: [
              answer.text,
              ...answer.suggestions.map((suggestion) => suggestionNote(suggestion, outcomes)),
            ]
              .join('\n')
              .slice(0, 8000),
          },
        ]
      : [],
  )
  return [...before.slice(1 - MOST_MESSAGES), { from: 'student', text: question }]
}

export type TextBlock = { kind: 'text'; text: string } | { kind: 'list'; items: string[] }

/**
 * Splits an answer into paragraphs and lists. It stays plain text, so a link or a picture hidden
 * in an answer never becomes one on the page.
 */
export function textBlocks(answer: string): TextBlock[] {
  const blocks: TextBlock[] = []
  for (const line of answer.replaceAll('**', '').split('\n')) {
    const text = line.trim()
    if (!text) continue
    const item = /^(?:[-*•]|\d+[.)])\s+(.+)$/.exec(text)?.[1]
    const last = blocks.at(-1)
    if (item === undefined) blocks.push({ kind: 'text', text: text.replace(/^#+\s+/, '') })
    else if (last?.kind === 'list') last.items.push(item)
    else blocks.push({ kind: 'list', items: [item] })
  }
  return blocks
}

/** "New task", "Edit assignment": the words the forms for them use. */
export function suggestionKind({ action, type }: Pick<Suggestion, 'action' | 'type'>) {
  const name = type ? TYPE_LABELS[type].toLowerCase() : 'task'
  return `${action === 'add' ? 'New' : 'Edit'} ${name}`
}

const FIELD_LABELS: Record<SuggestedField['field'], string> = {
  title: 'Title',
  due: 'Due',
  priority: 'Priority',
  status: 'Status',
  category: 'Category',
  subject: 'Subject',
}

/** What a suggestion sets, and what it was before. */
export function suggestionLines({ action, type, fields }: Suggestion, today: string) {
  const say = (field: SuggestedField['field'], value: SuggestedField['to']) => {
    if (value === null) return field === 'due' ? 'No date' : 'None'
    if (typeof value !== 'string') return dueLabel(value, today)
    if (field === 'priority') return PRIORITY_LABELS[value as TaskPriority]
    if (field !== 'status') return value
    return type
      ? (statusesFor(type).find(({ status }) => status === value)?.label ?? value)
      : STATUS_LABELS[value as TaskStatus]
  }
  return fields.map(({ field, from, to }) => ({
    label: FIELD_LABELS[field],
    value: say(field, to),
    was: action === 'change' ? say(field, from) : undefined,
  }))
}
