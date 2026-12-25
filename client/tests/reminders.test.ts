import { describe, expect, it } from 'vitest'
import { reminderDetail, reminderTitle, summaryTitle } from '@/features/reminders/reminder-text'
import { leadLabel, leadOptions } from '@/features/settings/reminder-leads'
import { formatTime } from '@/lib/dates'
import type { Block, Reminder } from '@/lib/types'

const base = { id: '1', at: '2026-12-21T06:30:00Z', isRead: false }
const TODAY = '2026-12-21'

const work = (kind: 'due' | 'late', type: 'exam' | 'assignment' | null, time: string | null) =>
  ({
    ...base,
    kind,
    work: {
      id: 'w',
      title: 'Algebra',
      kind: type ? 'academic' : 'task',
      type,
      due: { date: TODAY, time },
    },
  }) as Reminder

const block = { title: 'Physics', date: TODAY, start: '10:00' } as Block

describe('what a reminder says', () => {
  it('names the work and when it is due', () => {
    expect(reminderTitle(work('due', null, null))).toBe('Algebra')
    expect(reminderDetail(work('due', null, null), TODAY, '08:00')).toBe('Due: Today')
    expect(reminderDetail(work('due', 'exam', '12:00'), TODAY, '08:00')).toBe(
      `Exam: Today, ${formatTime('12:00')}`,
    )
    expect(reminderDetail(work('late', 'assignment', null), '2026-12-22', '00:01')).toBe(
      'Late: Yesterday',
    )
  })

  it('says whether a block has started', () => {
    const reminder: Reminder = { ...base, kind: 'block', block }
    expect(reminderTitle(reminder)).toBe('Physics')
    expect(reminderDetail(reminder, TODAY, '09:59')).toBe(`Starts at ${formatTime('10:00')}`)
    expect(reminderDetail(reminder, TODAY, '10:00')).toBe(`Started at ${formatTime('10:00')}`)
    // Just after midnight tomorrow, announced tonight.
    const tomorrow = { ...block, date: '2026-12-22', start: '00:05' }
    expect(reminderDetail({ ...reminder, block: tomorrow }, TODAY, '23:55')).toMatch(/^Starts at/)
  })

  it('counts only what there is in a summary', () => {
    expect(summaryTitle({ dueCount: 2, lateCount: 1 })).toBe('2 due today, 1 late')
    expect(summaryTitle({ dueCount: 0, lateCount: 3 })).toBe('3 late')
    expect(summaryTitle({ dueCount: 1, lateCount: 0 })).toBe('1 due today')
  })
})

describe('how long before', () => {
  it('uses the largest whole unit', () => {
    expect([0, 30, 60, 120, 1440, 10080].map(leadLabel)).toEqual([
      'When it starts',
      '30 minutes before',
      '1 hour before',
      '2 hours before',
      '1 day before',
      '7 days before',
    ])
  })

  it('keeps a saved time that is not one of the choices', () => {
    expect(leadOptions([15, 60], 45).map(({ minutes }) => minutes)).toEqual([15, 45, 60])
    expect(leadOptions([15, 60], 60)).toHaveLength(2)
  })
})
