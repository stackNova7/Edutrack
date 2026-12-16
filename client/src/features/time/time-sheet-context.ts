import { createContext, useContext } from 'react'
import type { TimeEntry } from '@/lib/types'

export interface TimeStart {
  task?: { id: string; title: string }
  date?: string
}

interface TimeSheetActions {
  addTime: (start?: TimeStart) => void
  editTime: (entry: TimeEntry) => void
}

export const TimeSheetContext = createContext<TimeSheetActions | null>(null)

/** Opens the one sheet for adding and fixing tracked time. */
export function useTimeSheet() {
  const actions = useContext(TimeSheetContext)
  if (!actions) throw new Error('useTimeSheet needs TimeSheetContext above it')
  return actions
}
