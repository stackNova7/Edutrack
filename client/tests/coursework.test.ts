import { describe, expect, it } from 'vitest'
import { isFinished, statusesFor, statusWhenTicked } from '@/features/academics/labels'
import { siteOf, toWebAddress } from '@/features/academics/web-address'

describe('toWebAddress', () => {
  it('adds https:// when it was left out', () => {
    expect(toWebAddress(' classroom.google.com/c/dbms ')).toBe(
      'https://classroom.google.com/c/dbms',
    )
    expect(toWebAddress('lab.example.edu:8443/brief')).toBe('https://lab.example.edu:8443/brief')
  })

  it('keeps a full address as it is', () => {
    expect(toWebAddress('http://example.edu/a?b=c#d')).toBe('http://example.edu/a?b=c#d')
  })

  it('refuses addresses that could run code or open something else', () => {
    for (const text of [
      'javascript:alert(1)',
      ' JaVaScRiPt:alert(1)',
      'java\nscript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'file:///C:/notes.txt',
      'mailto:someone@example.edu',
    ]) {
      expect(toWebAddress(text), text).toBeUndefined()
    }
  })

  it('refuses what isn’t an address at all', () => {
    for (const text of ['', '   ', 'chapter 4', 'notes', 'https://', 'http://?']) {
      expect(toWebAddress(text), text).toBeUndefined()
    }
  })
})

it('names a site the way people say it', () => {
  expect(siteOf('https://www.github.com/example/chat')).toBe('github.com')
  expect(siteOf('https://drive.google.com/x')).toBe('drive.google.com')
})

describe('finishing coursework', () => {
  it('hands work in, but an exam is simply over', () => {
    expect(statusWhenTicked({ type: 'assignment' })).toBe('submitted')
    expect(statusWhenTicked({ type: 'exam' })).toBe('completed')
  })

  it('never offers to hand in an exam', () => {
    const statuses = (type: 'exam' | 'project') => statusesFor(type).map(({ status }) => status)
    expect(statuses('project')).toEqual(['todo', 'in_progress', 'submitted', 'completed'])
    expect(statuses('exam')).toEqual(['todo', 'in_progress', 'completed'])
  })

  it('counts handed-in work as finished', () => {
    expect(isFinished('submitted')).toBe(true)
    expect(isFinished('in_progress')).toBe(false)
  })
})
