import { createContext, useContext } from 'react'
import type { Goal } from '@/lib/types'

interface GoalSheetActions {
  addGoal: (start?: { title?: string | undefined }) => void
  editGoal: (goal: Goal) => void
}

export const GoalSheetContext = createContext<GoalSheetActions | null>(null)

/** Opens the one sheet for goals the whole app shares. */
export function useGoalSheet() {
  const actions = useContext(GoalSheetContext)
  if (!actions) throw new Error('useGoalSheet needs GoalSheetContext above it')
  return actions
}
