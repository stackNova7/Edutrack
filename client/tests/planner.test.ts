import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  blocksAhead,
  dayBalance,
  daySummary,
  shortHours,
  soon,
  suggestTime,
  timelineOf,
} from '@/features/planner/timeline'
import { durationLabel, repeatLabel, timeIn, toMinutes, toTime } from '@/lib/dates'
import type { Block } from '@/lib/types'

// Labels follow the reader's English, so pin one.
beforeEach(() => vi.stubGlobal('navigator', { language: 'en-GB' }))
afterEach(() => vi.unstubAllGlobals())

const block = (title: string, start: string, end: string, more: Partial<Block> = {}): Block => ({
  id: title,
  title,
  date: '2026-12-14',
  start,
  end,
  minutes: toMinutes(end, true) - toMinutes(start),
  isCompleted: false,
  category: null,
  task: null,
  repeat: null,
  ...more,
})

/** The rows in short: "09:00 Physics", "10:00 free 60", "now 10:30". */
const rows = (blocks: Block[], now?: string) =>
  timelineOf(blocks, now).map((row) => {
    if (row.kind === 'block')
      return `${row.block.start} ${row.block.title}${row.isNow ? ' now' : ''}`
    if (row.kind === 'free') return `${row.start} free ${row.minutes}`
    if (row.kind === 'now') return `now ${row.time}`
    return `${row.start} rest`
  })

const physics = block('Physics', '09:00', '10:00')
const lab = block('Lab', '11:30', '13:00')

describe('the timeline', () => {
  it('shows the free time between blocks and after the last one', () => {
    expect(rows([physics, lab])).toEqual([
      '09:00 Physics',
      '10:00 free 90',
      '11:30 Lab',
      '13:00 rest',
    ])
    expect(rows([])).toEqual([])
  })

  it('leaves out gaps too short to use, and any rest after midnight', () => {
    const next = block('Maths', '10:10', '11:00')
    const late = block('Reading', '23:00', '00:00')
    expect(rows([physics, next, late])).toEqual([
      '09:00 Physics',
      '10:10 Maths',
      '11:00 free 720',
      '23:00 Reading',
    ])
  })

  it('puts the time now where it belongs', () => {
    expect(rows([physics, lab], '08:15')[0]).toBe('now 08:15')
    expect(rows([physics, lab], '09:00')[0]).toBe('09:00 Physics now')
    expect(rows([physics, lab], '10:20')).toEqual([
      '09:00 Physics',
      '10:00 free 90',
      'now 10:20',
      '11:30 Lab',
      '13:00 rest',
    ])
    expect(rows([physics, lab], '20:05').slice(-2)).toEqual(['13:00 rest', 'now 20:05'])
  })

  it('shows the time now once, even in a gap too short for a row', () => {
    const next = block('Maths', '10:10', '11:00')
    expect(rows([physics, next], '10:05')).toEqual([
      '09:00 Physics',
      'now 10:05',
      '10:10 Maths',
      '11:00 rest',
    ])
  })

  it('names the block another one overlaps, and measures free time from the later end', () => {
    const long = block('Project', '09:00', '12:00')
    const inside = block('Call', '10:00', '10:30')
    const after = block('Gym', '13:00', '14:00')
    const found = timelineOf([long, inside, after])
    expect(found[1]).toMatchObject({ overlaps: 'Project' })
    expect(found[2]).toMatchObject({ kind: 'free', start: '12:00', minutes: 60 })
    expect(found[3]).toMatchObject({ overlaps: undefined })
  })
})

describe('the suggested time', () => {
  it('is the first free hour from the morning on', () => {
    expect(suggestTime([])).toEqual({ start: '09:00', end: '10:00' })
    expect(suggestTime([physics])).toEqual({ start: '10:00', end: '11:00' })
  })

  it('stops where the next block starts, and skips gaps too short to use', () => {
    const next = block('Maths', '10:30', '11:20')
    expect(suggestTime([physics, next])).toEqual({ start: '10:00', end: '10:30' })
    expect(suggestTime([physics, next, lab])).toEqual({ start: '10:00', end: '10:30' })
    expect(suggestTime([next, lab], '10:20')).toEqual({ start: '13:00', end: '14:00' })
  })

  it('never goes past midnight', () => {
    expect(suggestTime([], '23:30')).toEqual({ start: '23:30', end: '00:00' })
    expect(suggestTime([block('Late', '20:00', '00:00')], '21:00')).toEqual({
      start: '23:00',
      end: '00:00',
    })
  })

  it('rounds the time now up to a quarter of an hour', () => {
    expect(soon('10:01')).toBe('10:15')
    expect(soon('10:15')).toBe('10:15')
    expect(soon('23:58')).toBe('23:45')
  })
})

describe('planned and done', () => {
  const college = { id: '1', name: 'College', color: '#2563eb' }
  const health = { id: '2', name: 'Health', color: '#d97706' }
  const day = [
    block('Gym', '07:00', '07:30', { category: health, isCompleted: true }),
    block('Physics', '09:00', '10:00', { category: college, isCompleted: true }),
    block('Maths', '10:00', '11:00', { category: college }),
    block('Lunch', '13:00', '13:45'),
  ]

  it('adds up the whole day and each category, the biggest first', () => {
    expect(dayBalance(day)).toEqual({
      planned: 195,
      done: 90,
      parts: [
        { category: college, planned: 120, done: 60 },
        { category: null, planned: 45, done: 0 },
        { category: health, planned: 30, done: 30 },
      ],
    })
  })

  it('says it in one line', () => {
    const summary = (blocks: Block[]) => daySummary(blocks).replaceAll('\u00a0', ' ')
    expect(summary([])).toBe('Nothing planned.')
    expect(summary([physics])).toBe('1 h planned')
    expect(summary(day)).toBe('1 h 30 min done of 3 h 15 min planned')
    expect(summary([{ ...physics, isCompleted: true }])).toBe('All 1 h done')
  })

  it('finds what is on now and still ahead', () => {
    expect(blocksAhead(day, '09:30').map(({ title }) => title)).toEqual(['Maths', 'Lunch'])
    expect(blocksAhead(day, '10:59').map(({ title }) => title)).toEqual(['Maths', 'Lunch'])
    expect(blocksAhead(day, '11:00').map(({ title }) => title)).toEqual(['Lunch'])
  })
})

describe('times and repeats in words', () => {
  it('reads midnight as the start or the end of a day', () => {
    expect(toMinutes('00:00')).toBe(0)
    expect(toMinutes('00:00', true)).toBe(1440)
    expect(toTime(1440)).toBe('00:00')
    expect(toTime(1500)).toBe('00:00') // a longer block would run past midnight
    expect(toTime(545)).toBe('09:05')
  })

  it('writes lengths of time', () => {
    expect(durationLabel(45)).toBe('45\u00a0min')
    expect(durationLabel(120)).toBe('2\u00a0h')
    expect(durationLabel(90)).toBe('1\u00a0h\u00a030\u00a0min')
    expect(shortHours(45)).toBe('45 min')
    expect(shortHours(210)).toBe('3.5 h')
  })

  it('knows the time in another zone', () => {
    const moment = new Date('2026-12-13T18:35:00Z')
    expect(timeIn('Asia/Kolkata', moment)).toBe('00:05')
    expect(timeIn('America/New_York', moment)).toBe('13:35')
  })

  it('names the days something repeats on', () => {
    expect(repeatLabel(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], 'mon')).toBe('Every day')
    expect(repeatLabel(['mon', 'tue', 'wed', 'thu', 'fri'], 'mon')).toBe('Every weekday')
    expect(repeatLabel(['tue'], 'mon')).toBe('Every Tuesday')
    expect(repeatLabel(['fri', 'mon', 'wed'], 'mon')).toBe('Every Mon, Wed and Fri')
    expect(repeatLabel(['sat', 'sun'], 'sun')).toBe('Every Sun and Sat')
  })
})
