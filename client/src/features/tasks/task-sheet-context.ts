import { createContext, useContext } from 'react'
import type { Task, TaskStatus } from '@/lib/types'

/**
 * What a new task starts with: the category, the day or the board's column being looked at, and
 * the title when it was typed somewhere else already.
 */
export interface TaskStart {
  title?: string | undefined
  status?: TaskStatus | undefined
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
