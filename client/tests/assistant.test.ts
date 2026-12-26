import { describe, expect, it } from 'vitest'
import {
  historyFor,
  suggestionKind,
  suggestionLines,
  textBlocks,
  type Turn,
} from '@/features/assistant/conversation'
import { formatTime } from '@/lib/dates'
import type { Suggestion } from '@/lib/types'

const TODAY = '2026-12-25'
const move: Suggestion = {
  id: 's1',
  action: 'change',
  kind: 'task',
  workId: 't1',
  title: 'Lab file',
  type: null,
  fields: [
    {
      field: 'due',
      from: { date: TODAY, time: null },
      to: { date: '2026-12-26', time: '18:30' },
    },
  ],
  input: { due: { date: '2026-12-26', time: '18:30' } },
}
const turn = (id: number, suggestions: Suggestion[] = []): Turn => ({
  id,
  question: `Question ${id}`,
  answer: { text: `Answer ${id}`, suggestions },
})

describe('what is sent with a question', () => {
  it('says what was suggested and what came of it', () => {
    const [, answer, question] = historyFor(
      [turn(1, [move])],
      { s1: { state: 'saved', workId: 't1' } },
      'An hour later, please',
    )
    expect(answer).toEqual({
      from: 'assistant',
      text: 'Answer 1\n[Suggested: change “Lab file”, due 2026-12-26 18:30. accepted.]',
    })
    expect(question).toEqual({ from: 'student', text: 'An hour later, please' })
    expect(historyFor([turn(1, [move])], {}, 'And?')[1]?.text).toContain('not answered yet')
  })

  it('leaves out questions without an answer, and the oldest messages', () => {
    const failed: Turn = { id: 9, question: 'Lost', failure: 'No connection' }
    expect(historyFor([failed], {}, 'Hello')).toEqual([{ from: 'student', text: 'Hello' }])
    const many = Array.from({ length: 20 }, (_, index) => turn(index))
    const sent = historyFor(many, {}, 'Last')
    expect(sent).toHaveLength(13)
    expect(sent[0]).toEqual({ from: 'student', text: 'Question 14' })
    expect(sent.at(-1)?.text).toBe('Last')
  })
})

describe('how an answer reads', () => {
  it('finds paragraphs and lists, and drops Markdown marks', () => {
    expect(
      textBlocks('## Today\n\n**Two** things:\n- Essay\n* Lab file\n1. Exam\nThat’s all.'),
    ).toEqual([
      { kind: 'text', text: 'Today' },
      { kind: 'text', text: 'Two things:' },
      { kind: 'list', items: ['Essay', 'Lab file', 'Exam'] },
      { kind: 'text', text: 'That’s all.' },
    ])
  })

  it('keeps links and pictures as plain words', () => {
    const text = '![x](https://bad.example/?q=secret) <img src=x>'
    expect(textBlocks(text)).toEqual([{ kind: 'text', text }])
  })
})

describe('how a suggestion reads', () => {
  it('names the kind of work', () => {
    expect(suggestionKind({ action: 'add', type: null })).toBe('New task')
    expect(suggestionKind({ action: 'add', type: 'lab_record' })).toBe('New lab record')
    expect(suggestionKind({ action: 'change', type: 'exam' })).toBe('Edit exam')
  })

  it('shows what it sets and what it was', () => {
    expect(suggestionLines(move, TODAY)).toEqual([
      { label: 'Due', value: `Tomorrow, ${formatTime('18:30')}`, was: 'Today' },
    ])
    const add: Suggestion = {
      ...move,
      action: 'add',
      kind: 'academic',
      type: 'assignment',
      fields: [
        { field: 'status', from: null, to: 'in_progress' },
        { field: 'subject', from: null, to: 'Physics' },
      ],
    }
    expect(suggestionLines(add, TODAY)).toEqual([
      { label: 'Status', value: 'In progress', was: undefined },
      { label: 'Subject', value: 'Physics', was: undefined },
    ])
    const clear: Suggestion = { ...move, fields: [{ field: 'due', from: null, to: null }] }
    expect(suggestionLines(clear, TODAY)[0]).toMatchObject({ value: 'No date', was: 'No date' })
  })
})
