import { describe, expect, it } from 'vitest'
import {
  changeStatus,
  isItemOverdue,
  NEW_ITEM,
  statusFitsType,
} from '../src/modules/academics/academic-status.js'

const MONDAY = new Date('2026-12-14T10:00:00Z')
const FRIDAY = new Date('2026-12-18T10:00:00Z')

describe('changeStatus', () => {
  const submitted = changeStatus(NEW_ITEM, 'submitted', MONDAY)

  it('records when work was handed in and when it was finished', () => {
    expect(submitted).toEqual({ status: 'submitted', submittedAt: MONDAY, completedAt: null })
    expect(changeStatus(submitted, 'completed', FRIDAY)).toEqual({
      status: 'completed',
      submittedAt: MONDAY,
      completedAt: FRIDAY,
    })
  })

  it('does not invent a hand-in date for work completed directly', () => {
    expect(changeStatus(NEW_ITEM, 'completed', FRIDAY).submittedAt).toBeNull()
  })

  it('keeps the first hand-in date when going back from completed to submitted', () => {
    const completed = changeStatus(submitted, 'completed', FRIDAY)
    expect(changeStatus(completed, 'submitted', FRIDAY)).toEqual(submitted)
  })

  it('clears both dates when reopened, and changes nothing when the status is the same', () => {
    const completed = changeStatus(submitted, 'completed', FRIDAY)
    expect(changeStatus(completed, 'in_progress', FRIDAY)).toEqual({
      status: 'in_progress',
      submittedAt: null,
      completedAt: null,
    })
    expect(changeStatus(completed, 'completed', new Date())).toEqual(completed)
  })
})

describe('isItemOverdue', () => {
  it('is true only for open work past its deadline, and never for exams', () => {
    const item = { type: 'assignment', status: 'todo', dueAt: MONDAY } as const
    expect(isItemOverdue(item, FRIDAY)).toBe(true)
    expect(isItemOverdue(item, MONDAY)).toBe(false)
    expect(isItemOverdue({ ...item, dueAt: null }, FRIDAY)).toBe(false)
    expect(isItemOverdue({ ...item, status: 'submitted' }, FRIDAY)).toBe(false)
    expect(isItemOverdue({ ...item, type: 'exam' }, FRIDAY)).toBe(false)
  })
})

describe('statusFitsType', () => {
  it('allows every status except a submitted exam', () => {
    expect(statusFitsType('exam', 'submitted')).toBe(false)
    expect(statusFitsType('exam', 'completed')).toBe(true)
    expect(statusFitsType('practical', 'submitted')).toBe(true)
  })
})
