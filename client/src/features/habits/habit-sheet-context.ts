import { createContext, useContext } from 'react'
import type { Habit } from '@/lib/types'

interface HabitSheetActions {
  addHabit: (start?: { name?: string | undefined }) => void
  editHabit: (habit: Habit) => void
}

export const HabitSheetContext = createContext<HabitSheetActions | null>(null)

/** Opens the one sheet for habits the whole app shares. */
export function useHabitSheet() {
  const actions = useContext(HabitSheetContext)
  if (!actions) throw new Error('useHabitSheet needs HabitSheetContext above it')
  return actions
}
