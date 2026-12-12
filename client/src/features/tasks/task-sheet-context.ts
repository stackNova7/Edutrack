import { createContext, useContext } from 'react'
import type { Task } from '@/lib/types'

/** What a new task starts with: the category or the day being looked at. */
export interface TaskStart {
  categoryId?: string | undefined
  date?: string | undefined
}

interface TaskSheetActions {
  addTask: (start?: TaskStart) => void
  editTask: (task: Task) => void
}

export const TaskSheetContext = createContext<TaskSheetActions | null>(null)

/** Opens the one task sheet the whole app shares. */
export function useTaskSheet() {
  const actions = useContext(TaskSheetContext)
  if (!actions) throw new Error('useTaskSheet needs TaskSheetContext above it')
  return actions
}
