import { createContext, useContext } from 'react'
import type { Task } from '@/lib/types'

interface TaskSheetActions {
  /** Opens an empty sheet, with the category filled in when the list is showing only one. */
  addTask: (categoryId?: string) => void
  editTask: (task: Task) => void
}

export const TaskSheetContext = createContext<TaskSheetActions | null>(null)

/** Opens the one task sheet the whole app shares. */
export function useTaskSheet() {
  const actions = useContext(TaskSheetContext)
  if (!actions) throw new Error('useTaskSheet needs TaskSheetContext above it')
  return actions
}
