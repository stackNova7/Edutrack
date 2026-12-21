import { describe, expect, it } from 'vitest'
import { type Columns, withMoves } from '@/features/tasks/board-moves'
import type { Task, TaskPriority, TaskStatus } from '@/lib/types'

interface Extra {
  due?: string
  priority?: TaskPriority
}

/** `due` is written as "2026-12-15" or "2026-12-15 18:00". */
function task(id: string, status: TaskStatus, { due, priority = 'medium' }: Extra = {}): Task {
  const [date = '', time = null] = due?.split(' ') ?? []
  return {
    id,
    title: id,
    description: null,
    status,
    priority,
    categoryId: null,
    category: null,
    due: due ? { date, time } : null,
    isOverdue: false,
    repeat: null,
    archived: false,
    subtasks: [],
  }
}

const page = (tasks: Task[], total = tasks.length) => ({ tasks, total, limit: 100, offset: 0 })

const columns: Columns = {
  todo: page([
    task('lab', 'todo', { due: '2026-12-15 18:00' }),
    task('read', 'todo', { due: '2026-12-15', priority: 'high' }),
    task('call', 'todo'),
  ]),
  in_progress: page([
    task('revise', 'in_progress', { due: '2026-12-13' }),
    task('essay', 'in_progress', { due: '2026-12-15 20:00' }),
    task('slides', 'in_progress', { due: '2026-12-15' }),
    task('tidy', 'in_progress'),
  ]),
  // There are more done tasks than the column shows.
  completed: page([task('run', 'completed'), task('books', 'completed')], 40),
}

const ids = (shown: Columns, status: TaskStatus) => shown[status].tasks.map(({ id }) => id)

describe('moves on the board that are still being saved', () => {
  it('changes nothing when there are none', () => {
    expect(withMoves(columns, [])).toEqual(columns)
  })

  it('places a task by date, then time, then priority', () => {
    const place = (id: string) =>
      ids(withMoves(columns, [{ id, status: 'in_progress' }]), 'in_progress')
    expect(place('lab')).toEqual(['revise', 'lab', 'essay', 'slides', 'tidy'])
    // No time means any time that day, so it comes after the ones with a time.
    expect(place('read')).toEqual(['revise', 'essay', 'read', 'slides', 'tidy'])
    expect(place('call')).toEqual(['revise', 'essay', 'slides', 'tidy', 'call'])
  })

  it('takes the task out of its old column and counts again', () => {
    const shown = withMoves(columns, [{ id: 'lab', status: 'in_progress' }])
    expect(ids(shown, 'todo')).toEqual(['read', 'call'])
    expect([shown.todo.total, shown.in_progress.total]).toEqual([2, 5])
    expect(shown.in_progress.tasks.find(({ id }) => id === 'lab')?.status).toBe('in_progress')
  })

  it('puts a finished task on top', () => {
    const shown = withMoves(columns, [{ id: 'slides', status: 'completed' }])
    expect(ids(shown, 'completed')).toEqual(['slides', 'run', 'books'])
    expect(shown.completed.total).toBe(41)
  })

  it('shows several moves at once', () => {
    const shown = withMoves(columns, [
      { id: 'lab', status: 'completed' },
      { id: 'run', status: 'todo' },
    ])
    expect(ids(shown, 'completed')).toEqual(['lab', 'books'])
    expect(ids(shown, 'todo')).toEqual(['read', 'call', 'run'])
  })

  it('leaves other changes, finished moves and unknown tasks alone', () => {
    const shown = withMoves(columns, [
      { id: 'lab' },
      { id: 'revise', status: 'in_progress' },
      { id: 'elsewhere', status: 'completed' },
    ])
    expect(shown).toEqual(columns)
  })

  it('does not touch the tasks it was given', () => {
    const before = structuredClone(columns)
    withMoves(columns, [{ id: 'lab', status: 'completed' }])
    expect(columns).toEqual(before)
  })
})
