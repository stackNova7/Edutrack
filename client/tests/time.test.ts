import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  elapsedLabel,
  entryTitle,
  lastHour,
  runningSeconds,
  spentLabel,
  whenLabel,
} from '@/features/time/time-labels'
import type { TimeEntry } from '@/lib/types'

beforeEach(() => vi.stubGlobal('navigator', { language: 'en-GB' }))
afterEach(() => vi.unstubAllGlobals())

const entry = (more: Partial<TimeEntry> = {}): TimeEntry => ({
  id: 'e1',
  label: null,
  task: null,
  startedAt: '2026-12-16T08:30:00.000Z',
  endedAt: '2026-12-16T10:00:00.000Z',
  date: '2026-12-16',
  start: '14:00',
  end: '15:30',
  seconds: 5400,
  ...more,
})

describe('timer labels', () => {
  it('shows a running timer as a clock', () => {
    expect(elapsedLabel(0)).toBe('0:00')
    expect(elapsedLabel(65.9)).toBe('1:05')
    expect(elapsedLabel(3725)).toBe('1:02:05')
    expect(elapsedLabel(-3)).toBe('0:00')
    expect(runningSeconds(entry(), Date.parse('2026-12-16T08:31:00Z'))).toBe(60)
  })

  it('puts time spent in words', () => {
    expect(spentLabel(30)).toBe('Under a minute')
    expect(spentLabel(5400)).toBe('1 h 30 min')
    expect(spentLabel(119)).toBe('1 min')
  })

  it('names what the time was for', () => {
    expect(entryTitle(entry())).toBe('Focus time')
    expect(entryTitle(entry({ label: 'Revision' }))).toBe('Revision')
    expect(
      entryTitle(entry({ label: 'Draft', task: { id: 't', title: 'Lab report', status: 'todo' } })),
    ).toBe('Lab report')
  })

  it('says when, or since when while it runs', () => {
    expect(whenLabel(entry(), '2026-12-16')).toBe('Today, 14:00 to 15:30')
    expect(whenLabel(entry({ end: null, endedAt: null }), '2026-12-17')).toBe(
      'Yesterday, since 14:00',
    )
  })

  it('suggests the hour up to now for time added by hand', () => {
    expect(lastHour('15:47')).toEqual({ start: '14:45', end: '15:45' })
    expect(lastHour('00:20')).toEqual({ start: '00:00', end: '00:20' })
    expect(lastHour('00:02')).toEqual({ start: '00:00', end: '00:05' })
  })
})
