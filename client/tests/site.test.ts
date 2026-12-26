import { describe, expect, it } from 'vitest'
import { exampleEntries, exampleTasks, typedTask } from '@/features/site/example-planner'
import { isDraft } from '@/features/site/operator'
import { addDays } from '@/lib/dates'

// A plain day, a leap day, the turn of a year and a month that starts on a Sunday.
const DAYS = ['2026-12-13', '2028-02-29', '2026-12-31', '2026-02-01']

describe('the example planner', () => {
  it.each(DAYS)('shows something late, due today and coming up on %s', (today) => {
    const entries = exampleEntries(today)
    expect(entries.filter((entry) => entry.isOverdue).map((entry) => entry.title)).toEqual([
      'Optics lab record',
    ])
    expect(entries.filter(({ due }) => due.date === today)).toHaveLength(3)
    const exam = entries.find(({ title }) => title === 'Maths mid-semester')
    expect(exam?.due).toEqual({ date: addDays(today, 4), time: '09:30' })
  })

  it('lists entries earliest first, each with an id of its own', () => {
    const entries = exampleEntries('2026-12-13')
    const dates = entries.map(({ due }) => due.date)
    expect(dates).toEqual([...dates].sort())
    expect(new Set(entries.map(({ id }) => id)).size).toBe(entries.length)
  })

  it('never shows finished work as late', () => {
    const entries = exampleEntries('2026-12-13')
    expect(entries.filter((entry) => entry.isDone && entry.isOverdue)).toEqual([])
    expect(entries.filter((entry) => entry.isDone && entry.due.date >= '2026-12-13')).toEqual([])
  })

  it('has tasks in every column of the board, with the same dates as the calendar', () => {
    const today = '2026-12-13'
    const tasks = exampleTasks(today)
    expect(new Set(tasks.map(({ status }) => status))).toEqual(
      new Set(['todo', 'in_progress', 'completed']),
    )
    const entries = exampleEntries(today)
    const dated = tasks.filter((task) => task.due)
    expect(dated).not.toHaveLength(0)
    for (const { title, due } of dated) {
      expect(entries.find((entry) => entry.title === title)?.due.date).toBe(due?.date)
    }
  })

  it('makes what a visitor types a task due today', () => {
    expect(typedTask('Buy graph paper', 'typed 0', '2026-12-13')).toMatchObject({
      id: 'typed 0',
      title: 'Buy graph paper',
      kind: 'task',
      due: { date: '2026-12-13', time: null },
      isDone: false,
      isOverdue: false,
    })
  })
})

describe('the draft notice on the Terms and the Privacy Policy', () => {
  const filledIn = {
    name: 'A Name',
    email: 'hello@example.com',
    country: 'A country',
    minimumAge: '13',
    hostingCompany: 'A host',
    emailCompany: 'Example Mail',
    logDays: '30',
  }

  it('goes once every detail is filled in, and not before', () => {
    expect(isDraft(filledIn)).toBe(false)
    expect(isDraft({ ...filledIn, logDays: '[NUMBER]' })).toBe(true)
  })
})
