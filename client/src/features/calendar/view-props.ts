import type { CalendarEntry } from '@/lib/types'
import type { CalendarState } from './calendar-view'

export interface ViewProps {
  state: CalendarState
  today: string
  /** The weeks on screen, each from its first day. */
  weeks: string[][]
  entriesOn: (date: string) => CalendarEntry[]
  /** Whether what's due has loaded. The days themselves are always there. */
  status: 'pending' | 'error' | 'success'
  addressOf: (changes: Partial<CalendarState>) => { search: string }
}
